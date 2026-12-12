import {
  bodyRect,
  unionBounds,
  viewRect,
  worldEdge,
  type Placement,
  type RoomTile,
} from "tiling-puzzle";

const MARKER_INSET_MM = 4;

export const previewShapes = (placements: readonly Placement[], tiles: readonly RoomTile[]) => {
  const shapes = placements.flatMap((placement) => {
    const tile = tiles.find((t) => t.id === placement.id);
    if (!tile) {
      return [];
    }
    const body = bodyRect(placement, tile.spec);
    const view = viewRect(placement, tile.spec);
    const left = body.x + MARKER_INSET_MM;
    const right = body.x + body.width - MARKER_INSET_MM;
    const top = body.y + MARKER_INSET_MM;
    const bottom = body.y + body.height - MARKER_INSET_MM;
    const marker = {
      bottom: { x1: left, x2: right, y1: bottom, y2: bottom },
      left: { x1: left, x2: left, y1: top, y2: bottom },
      right: { x1: right, x2: right, y1: top, y2: bottom },
      top: { x1: left, x2: right, y1: top, y2: top },
    }[worldEdge("top", placement.rotation)];
    return [
      {
        body,
        connected: tile.connected,
        id: tile.id,
        label: tile.label,
        marker,
        rotation: placement.rotation,
        view,
      },
    ];
  });
  const bodies = unionBounds(shapes.map((s) => s.body));
  const margin = 10;
  return {
    bodies,
    shapes,
    viewBox: `${bodies.x - margin} ${bodies.y - margin} ${bodies.width + margin * 2} ${bodies.height + margin * 2}`,
    views: unionBounds(shapes.map((s) => s.view)),
  };
};
