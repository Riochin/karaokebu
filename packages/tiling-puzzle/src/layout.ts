import {
  bodyRect,
  contactSide,
  EDGES,
  fitImage,
  oppositeEdge,
  rectsOverlap,
  rotateVec,
  ROTATIONS,
  unionBounds,
  viewRect,
  worldEdge,
  type Edge,
  type Placement,
  type Rect,
  type TileSpec,
} from "#/geometry.ts";
import { packRects } from "#/packing.ts";

export type LayoutTile = { id: string; spec: TileSpec };

const MIN_CONTACT_RATIO = 0.4;
const ATTEMPTS_PER_TILE = 400;

const pick = <T>(items: readonly T[], random: () => number): T =>
  items[Math.min(items.length - 1, Math.floor(random() * items.length))];

const attachCenter = (
  anchor: Rect,
  { edge, size, slide }: { edge: Edge; size: { width: number; height: number }; slide: number },
) => {
  const along = edge === "left" || edge === "right" ? "y" : "x";
  const anchorLength = along === "y" ? anchor.height : anchor.width;
  const ownLength = along === "y" ? size.height : size.width;
  const contact = Math.min(anchorLength, ownLength) * MIN_CONTACT_RATIO;
  const range = (anchorLength + ownLength) / 2 - contact;
  const offset = (slide * 2 - 1) * range;
  const cx = anchor.x + anchor.width / 2;
  const cy = anchor.y + anchor.height / 2;
  return {
    bottom: { x: cx + offset, y: anchor.y + anchor.height + size.height / 2 },
    left: { x: anchor.x - size.width / 2, y: cy + offset },
    right: { x: anchor.x + anchor.width + size.width / 2, y: cy + offset },
    top: { x: cx + offset, y: anchor.y - size.height / 2 },
  }[edge];
};

const TOP_CLEARANCE_MM = 50;

type Placed = { placement: Placement; rect: Rect };

const topCenter = ({ placement: { rotation }, rect }: Placed) => {
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  return {
    bottom: { x: cx, y: rect.y + rect.height },
    left: { x: rect.x, y: cy },
    right: { x: rect.x + rect.width, y: cy },
    top: { x: cx, y: rect.y },
  }[worldEdge("top", rotation)];
};

export const topsMeet = (a: Placed, b: Placed) => {
  const topA = topCenter(a);
  const topB = topCenter(b);
  const contact = contactSide(a.rect, b.rect);
  const facing =
    contact !== null &&
    worldEdge("top", a.placement.rotation) === contact.edge &&
    worldEdge("top", b.placement.rotation) === oppositeEdge(contact.edge);
  return facing || Math.hypot(topA.x - topB.x, topA.y - topB.y) < TOP_CLEARANCE_MM;
};

const normalize = (placed: readonly Placed[]): Placement[] => {
  const bounds = unionBounds(placed.map((p) => p.rect));
  return placed.map(({ placement: { id, rotation, x, y } }) => ({
    id,
    rotation,
    x: x - Math.floor(bounds.x),
    y: y - Math.floor(bounds.y),
  }));
};

const placeTiles = (
  fixed: readonly Placed[],
  tiles: readonly LayoutTile[],
  random: () => number,
): Placement[] => {
  const placed = [...fixed];
  for (const tile of tiles) {
    for (let attempt = 0; attempt < ATTEMPTS_PER_TILE; attempt++) {
      const rotation = pick(ROTATIONS, random);
      const probe: Placement = { id: tile.id, rotation, x: 0, y: 0 };
      const size = bodyRect(probe, tile.spec);
      const anchor = placed.length > 0 ? pick(placed, random) : null;
      const center = anchor
        ? attachCenter(anchor.rect, { edge: pick(EDGES, random), size, slide: random() })
        : { x: 0, y: 0 };
      const placement: Placement = {
        ...probe,
        x: Math.round(center.x),
        y: Math.round(center.y),
      };
      const candidate = { placement, rect: bodyRect(placement, tile.spec) };
      if (
        placed.every(
          (other) => !rectsOverlap(other.rect, candidate.rect) && !topsMeet(other, candidate),
        )
      ) {
        placed.push(candidate);
        break;
      }
    }
  }
  if (placed.length !== fixed.length + tiles.length) {
    throw new Error("failed to place every tile");
  }
  return normalize(placed);
};

const packTiles = (tiles: readonly LayoutTile[], random: () => number): Placement[] | null => {
  const cells = tiles.map(({ spec }) => ({
    height: Math.ceil(spec.bodyHeightMm),
    width: Math.ceil(spec.bodyWidthMm),
  }));
  const { rects } = packRects(cells);
  const combinations = 2 ** tiles.length;
  const first = Math.floor(random() * combinations);
  for (let step = 0; step < combinations; step++) {
    const flips = (first + step) % combinations;
    const placed = tiles.map(({ id, spec }, i): Placed => {
      const { rotation, x, y } = rects[i];
      const { height, width } = cells[i];
      const placement: Placement = {
        id,
        rotation: ROTATIONS[rotation / 90 + (Math.floor(flips / 2 ** i) % 2) * 2],
        x: x + (rotation === 90 ? height : width) / 2,
        y: y + (rotation === 90 ? width : height) / 2,
      };
      return { placement, rect: bodyRect(placement, spec) };
    });
    if (placed.every((a, i) => placed.slice(i + 1).every((b) => !topsMeet(a, b)))) {
      return normalize(placed);
    }
  }
  return null;
};

const placedFrom = (
  placements: readonly Placement[],
  specs: ReadonlyMap<string, TileSpec>,
): Placed[] =>
  placements.flatMap((placement) => {
    const spec = specs.get(placement.id);
    return spec ? [{ placement, rect: bodyRect(placement, spec) }] : [];
  });

const mediaCoverArea = (
  placements: readonly Placement[],
  specs: ReadonlyMap<string, TileSpec>,
  mediaAspect: number,
) => {
  const views = placements.flatMap((placement) => {
    const spec = specs.get(placement.id);
    return spec ? [viewRect(placement, spec)] : [];
  });
  const cover = fitImage(unionBounds(views), { height: 1, width: mediaAspect }, "cover");
  return cover.width * cover.height;
};

export const ARRANGEMENTS = ["packed", "scattered"] as const;

export type Arrangement = (typeof ARRANGEMENTS)[number];

export const generateLayout = (
  tiles: readonly LayoutTile[],
  {
    arrangement,
    mediaAspect,
    random,
  }: { arrangement: Arrangement; mediaAspect: number; random: () => number },
): Placement[] => {
  const specs = new Map(tiles.map((t) => [t.id, t.spec]));
  const shuffled = tiles.toSorted(() => random() - 0.5);
  const upright =
    (arrangement === "packed" ? packTiles(shuffled, random) : null) ??
    placeTiles([], shuffled, random);
  const turned = normalize(
    placedFrom(
      upright.map(({ id, rotation, x, y }) => ({
        id,
        rotation: ROTATIONS[(ROTATIONS.indexOf(rotation) + 1) % ROTATIONS.length],
        ...rotateVec({ x, y }, 90),
      })),
      specs,
    ),
  );
  return mediaCoverArea(turned, specs, mediaAspect) < mediaCoverArea(upright, specs, mediaAspect)
    ? turned
    : upright;
};

export const extendLayout = (
  { placements, specs }: { placements: readonly Placement[]; specs: ReadonlyMap<string, TileSpec> },
  tile: LayoutTile,
  random: () => number,
): Placement[] => placeTiles(placedFrom(placements, specs), [tile], random);

export const shrinkLayout = (
  placements: readonly Placement[],
  specs: ReadonlyMap<string, TileSpec>,
  removedId: string,
): Placement[] =>
  normalize(
    placedFrom(
      placements.filter((p) => p.id !== removedId),
      specs,
    ),
  );

export type Neighbor = { id: string; edge: Edge; from: number; to: number };

export const neighborsOf = (
  id: string,
  placements: readonly Placement[],
  specs: ReadonlyMap<string, TileSpec>,
): Neighbor[] => {
  const self = placements.find((p) => p.id === id);
  const selfSpec = specs.get(id);
  if (!self || !selfSpec) {
    return [];
  }
  const rect = bodyRect(self, selfSpec);
  return placements.flatMap((other) => {
    const spec = specs.get(other.id);
    const contact = other.id !== id && spec ? contactSide(rect, bodyRect(other, spec)) : null;
    return contact ? [{ id: other.id, ...contact }] : [];
  });
};

export const isConnectedLayout = (
  placements: readonly Placement[],
  specs: ReadonlyMap<string, TileSpec>,
) => {
  const reached = new Set(placements.slice(0, 1).map((p) => p.id));
  const queue = [...reached];
  for (let id = queue.shift(); id !== undefined; id = queue.shift()) {
    for (const neighbor of neighborsOf(id, placements, specs)) {
      if (!reached.has(neighbor.id)) {
        reached.add(neighbor.id);
        queue.push(neighbor.id);
      }
    }
  }
  return reached.size === placements.length;
};
