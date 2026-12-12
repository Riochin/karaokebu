import { z } from "zod";

import { EDGES, ROTATIONS } from "#/geometry.ts";

export const PUZZLE_LIMITS = {
  imageBytes: 1_500_000,
  maxTiles: 10,
  messageBytes: 8192,
  minTiles: 3,
  sockets: 24,
} as const;

const mm = z.number().min(10).max(600);
const time = z.number().nonnegative();

const tileSpecSchema = z.object({
  bodyHeightMm: mm,
  bodyWidthMm: mm,
  viewHeightMm: mm,
  viewWidthMm: mm,
});

export const tileDeviceSchema = z.object({
  label: z.string().min(1).max(40),
  sizeSource: z.enum(["catalog", "card", "estimate"]),
  spec: tileSpecSchema,
});

export const imageChoiceSchema = z.discriminatedUnion("kind", [
  z.object({ id: z.string().regex(/^[a-z0-9-]{1,32}$/), kind: z.literal("sample") }),
  z.object({ kind: z.literal("upload"), version: z.number().int().positive() }),
]);

const edgeSchema = z.enum(EDGES).nullable();

const secretSchema = z.string().min(16).max(128);

const helloSchema = z.discriminatedUnion("role", [
  z.object({ role: z.literal("admin"), secret: secretSchema, type: z.literal("hello") }),
  z.object({
    device: tileDeviceSchema,
    id: z.uuid(),
    role: z.literal("tile"),
    secret: secretSchema,
    type: z.literal("hello"),
  }),
]);

const clientMessageSchema = z.discriminatedUnion("type", [
  helloSchema,
  z.object({ device: tileDeviceSchema, type: z.literal("device") }),
  z.object({ t0: z.number(), type: z.literal("ping") }),
  z.object({ image: imageChoiceSchema, type: z.literal("start") }),
  z.object({ type: z.literal("reset") }),
  z.object({
    segment: z.object({ endAt: time, enter: edgeSchema, exit: edgeSchema, startAt: time }),
    type: z.literal("trace"),
  }),
]);

const placementSchema = z.object({
  id: z.uuid(),
  rotation: z.union(ROTATIONS.map((r) => z.literal(r))),
  x: z.number(),
  y: z.number(),
});

const roomTileSchema = tileDeviceSchema.extend({ connected: z.boolean(), id: z.uuid() });

const judgementSchema = z.object({
  at: time,
  matched: z.number().int().nonnegative(),
  ok: z.boolean(),
  orientationOk: z.boolean(),
  total: z.number().int().nonnegative(),
  unvisited: z.number().int().nonnegative(),
});

export const puzzleStateSchema = z.object({
  adminConnected: z.boolean(),
  judgement: judgementSchema.nullable(),
  phase: z.enum(["lobby", "playing", "solved"]),
  puzzle: z
    .object({
      image: imageChoiceSchema,
      placements: z.array(placementSchema).max(PUZZLE_LIMITS.maxTiles),
      startedAt: time,
    })
    .nullable(),
  solvedAt: time.nullable(),
  tiles: z.array(roomTileSchema).max(PUZZLE_LIMITS.sockets),
});

const serverMessageSchema = z.discriminatedUnion("type", [
  puzzleStateSchema.extend({ type: z.literal("state") }),
  z.object({ serverTime: z.number(), t0: z.number(), type: z.literal("pong") }),
]);

export type TileDevice = z.infer<typeof tileDeviceSchema>;
export type ImageChoice = z.infer<typeof imageChoiceSchema>;
export type RoomTile = z.infer<typeof roomTileSchema>;
export type PuzzleState = z.infer<typeof puzzleStateSchema>;
export type PuzzleClientMessage = z.infer<typeof clientMessageSchema>;
export type PuzzleServerMessage = z.infer<typeof serverMessageSchema>;

const parseJson = (raw: string): unknown => {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
};

export const parsePuzzleClientMessage = (raw: string) =>
  clientMessageSchema.safeParse(parseJson(raw)).data;

export const parsePuzzleServerMessage = (raw: string) =>
  serverMessageSchema.safeParse(parseJson(raw)).data;
