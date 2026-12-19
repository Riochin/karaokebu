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

export const generateLayout = (
  tiles: readonly LayoutTile[],
  random: () => number,
  mediaAspect: number,
): Placement[] => {
  const specs = new Map(tiles.map((t) => [t.id, t.spec]));
  const upright = placeTiles(
    [],
    tiles.toSorted(() => random() - 0.5),
    random,
  );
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

const reachableFrom = (
  id: string,
  placements: readonly Placement[],
  specs: ReadonlyMap<string, TileSpec>,
) => {
  const reached = new Set([id]);
  for (const member of reached) {
    for (const neighbor of neighborsOf(member, placements, specs)) {
      reached.add(neighbor.id);
    }
  }
  return reached;
};

export const isConnectedLayout = (
  placements: readonly Placement[],
  specs: ReadonlyMap<string, TileSpec>,
) =>
  placements.length === 0 ||
  reachableFrom(placements[0].id, placements, specs).size === placements.length;

export const normalizeLayout = (
  placements: readonly Placement[],
  specs: ReadonlyMap<string, TileSpec>,
): Placement[] => normalize(placedFrom(placements, specs));

const groupsOf = (placements: readonly Placement[], specs: ReadonlyMap<string, TileSpec>) => {
  const groups: string[][] = [];
  for (const { id } of placements) {
    if (groups.every((group) => !group.includes(id))) {
      groups.push([...reachableFrom(id, placements, specs)]);
    }
  }
  return groups;
};

export const layoutProblems = (
  placements: readonly Placement[],
  specs: ReadonlyMap<string, TileSpec>,
): Set<string> => {
  const placed = placedFrom(placements, specs);
  const overlapping = placed.flatMap((a, i) =>
    placed
      .slice(i + 1)
      .flatMap((b) => (rectsOverlap(a.rect, b.rect) ? [a.placement.id, b.placement.id] : [])),
  );
  const [, ...apart] = groupsOf(
    placed.map((p) => p.placement),
    specs,
  ).toSorted((a, b) => b.length - a.length);
  return new Set([...overlapping, ...apart.flat()]);
};

const SNAP_MM = 16;

const nearest = (options: readonly number[]) =>
  options.filter((d) => Math.abs(d) <= SNAP_MM).toSorted((a, b) => Math.abs(a) - Math.abs(b))[0] ??
  0;

export const snapPlacement = (
  moving: Placement,
  placements: readonly Placement[],
  specs: ReadonlyMap<string, TileSpec>,
): Placement => {
  const spec = specs.get(moving.id);
  if (!spec) {
    return moving;
  }
  const rect = bodyRect(moving, spec);
  const others = placedFrom(
    placements.filter((p) => p.id !== moving.id),
    specs,
  ).map((p) => p.rect);
  const dx = nearest(
    others.flatMap((o) =>
      o.y < rect.y + rect.height && rect.y < o.y + o.height
        ? [o.x + o.width - rect.x, o.x - (rect.x + rect.width)]
        : [],
    ),
  );
  const dy = nearest(
    others.flatMap((o) =>
      o.x < rect.x + rect.width && rect.x < o.x + o.width
        ? [o.y + o.height - rect.y, o.y - (rect.y + rect.height)]
        : [],
    ),
  );
  return { ...moving, x: moving.x + dx, y: moving.y + dy };
};
