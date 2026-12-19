import {
  fitImage,
  layoutProblems,
  ROTATIONS,
  snapPlacement,
  unionBounds,
  viewRect,
  type Placement,
  type Rect,
  type Size,
  type TileSpec,
  type Vec,
} from "tiling-puzzle";

import type { RoomTile } from "websocket-contract";

export type Arrangement = {
  frame: Rect;
  placements: Placement[];
  selected: string | null;
  drag: { id: string; from: Vec; start: Placement } | null;
};

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

const specsOf = (tiles: readonly RoomTile[]): Map<string, TileSpec> =>
  new Map(tiles.map((t) => [t.id, t.spec]));

export const startArrangement = (
  source: Size,
  placements: readonly Placement[],
  tiles: readonly RoomTile[],
): Arrangement => {
  const specs = specsOf(tiles);
  const views = placements.flatMap((p) => {
    const spec = specs.get(p.id);
    return spec ? [viewRect(p, spec)] : [];
  });
  return {
    drag: null,
    frame: fitImage(unionBounds(views), source, "cover"),
    placements: [...placements],
    selected: null,
  };
};

export const arrangementProblems = (arrangement: Arrangement, tiles: readonly RoomTile[]) =>
  layoutProblems(arrangement.placements, specsOf(tiles));

export const grabTile = (arrangement: Arrangement, id: string, from: Vec): Arrangement => {
  const start = arrangement.placements.find((p) => p.id === id);
  return start ? { ...arrangement, drag: { from, id, start }, selected: id } : arrangement;
};

export const dragTile = (
  arrangement: Arrangement,
  tiles: readonly RoomTile[],
  { to, mmPerPx }: { to: Vec; mmPerPx: number },
): Arrangement => {
  const { drag, frame } = arrangement;
  if (!drag) {
    return arrangement;
  }
  const moved: Placement = {
    ...drag.start,
    x: clamp(drag.start.x + (to.x - drag.from.x) * mmPerPx, frame.x, frame.x + frame.width),
    y: clamp(drag.start.y + (to.y - drag.from.y) * mmPerPx, frame.y, frame.y + frame.height),
  };
  const snapped = snapPlacement(moved, arrangement.placements, specsOf(tiles));
  return {
    ...arrangement,
    placements: arrangement.placements.map((p) => (p.id === drag.id ? snapped : p)),
  };
};

export const dropTile = (arrangement: Arrangement): Arrangement => ({ ...arrangement, drag: null });

export const rotateSelected = (
  arrangement: Arrangement,
  tiles: readonly RoomTile[],
): Arrangement => {
  const { selected } = arrangement;
  const current = arrangement.placements.find((p) => p.id === selected);
  if (!current) {
    return arrangement;
  }
  const turned = snapPlacement(
    {
      ...current,
      rotation: ROTATIONS[(ROTATIONS.indexOf(current.rotation) + 1) % ROTATIONS.length],
    },
    arrangement.placements,
    specsOf(tiles),
  );
  return {
    ...arrangement,
    placements: arrangement.placements.map((p) => (p.id === selected ? turned : p)),
  };
};
