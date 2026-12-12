export {
  bodyRect,
  EDGES,
  fitImage,
  oppositeEdge,
  rotateVec,
  ROTATIONS,
  strokeCrossings,
  unionBounds,
  viewRect,
  worldEdge,
  type Edge,
  type Placement,
  type Rect,
  type Rotation,
  type TileSpec,
  type Vec,
} from "#/geometry.ts";
export { judgeTrace, JUDGE, type Judgement, type TraceSegment } from "#/judge.ts";
export { generateLayout, isOnPerimeter, neighborsOf, type LayoutTile } from "#/layout.ts";
export {
  imageChoiceSchema,
  parsePuzzleClientMessage,
  parsePuzzleServerMessage,
  PUZZLE_LIMITS,
  puzzleStateSchema,
  tileDeviceSchema,
  type ImageChoice,
  type PuzzleClientMessage,
  type PuzzleServerMessage,
  type PuzzleState,
  type RoomTile,
  type TileDevice,
} from "#/messages.ts";
