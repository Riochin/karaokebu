import {
  bodyRect,
  contactSide,
  EDGES,
  rectsOverlap,
  ROTATIONS,
  unionBounds,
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

export const generateLayout = (tiles: readonly LayoutTile[], random: () => number): Placement[] => {
  const order = tiles.toSorted(() => random() - 0.5);
  const placed: { placement: Placement; rect: Rect }[] = [];
  for (const tile of order) {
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
      const rect = bodyRect(placement, tile.spec);
      if (placed.every((other) => !rectsOverlap(other.rect, rect))) {
        placed.push({ placement, rect });
        break;
      }
    }
  }
  if (placed.length !== tiles.length) {
    throw new Error("failed to place every tile");
  }
  const bounds = unionBounds(placed.map((p) => p.rect));
  return placed.map(({ placement: { id, rotation, x, y } }) => ({
    id,
    rotation,
    x: x - Math.floor(bounds.x),
    y: y - Math.floor(bounds.y),
  }));
};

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

const COVER_TOLERANCE_MM = 2;

const coversSpan = (spans: readonly { from: number; to: number }[], from: number, to: number) => {
  let reached = from;
  for (const span of spans.toSorted((a, b) => a.from - b.from)) {
    if (span.from > reached + COVER_TOLERANCE_MM) {
      return false;
    }
    reached = Math.max(reached, span.to);
  }
  return reached >= to - COVER_TOLERANCE_MM;
};

export const isOnPerimeter = (
  id: string,
  placements: readonly Placement[],
  specs: ReadonlyMap<string, TileSpec>,
) => {
  const self = placements.find((p) => p.id === id);
  const spec = specs.get(id);
  if (!self || !spec) {
    return false;
  }
  const rect = bodyRect(self, spec);
  const neighbors = neighborsOf(id, placements, specs);
  return EDGES.some((edge) => {
    const spans = neighbors.filter((n) => n.edge === edge);
    return edge === "left" || edge === "right"
      ? !coversSpan(spans, rect.y, rect.y + rect.height)
      : !coversSpan(spans, rect.x, rect.x + rect.width);
  });
};
