import { z } from "zod";

export const CLOSE_CODE = { rejected: 4003, replaced: 4000 } as const;

export const roomIdSchema = z.string().regex(/^[a-z0-9-]{4,32}$/);

const finite = z.number();
const seq = z.number().int().nonnegative();

const poseSchema = z.object({
  rotation: finite,
  x: finite,
  y: finite,
});

export const deviceSchema = z.object({
  heightMm: finite.positive().max(5000),
  id: z.uuid(),
  label: z.string().min(1).max(40),
  pose: poseSchema,
  widthMm: finite.positive().max(5000),
});

const ballSchema = z.object({
  vx: finite,
  vy: finite,
  x: finite,
  y: finite,
});

const handoffSchema = z.object({
  ball: ballSchema,
  sentAt: finite,
  seq,
});

const poseUpdateSchema = z.object({ id: z.uuid(), pose: poseSchema });

const clientMessageSchema = z.discriminatedUnion("type", [
  z.object({
    device: deviceSchema,
    holdsBall: z.boolean(),
    secret: z.string().min(16).max(128),
    type: z.literal("hello"),
  }),
  z.object({ device: deviceSchema, type: z.literal("device") }),
  z.object({ poses: z.array(poseUpdateSchema).max(64), type: z.literal("layout") }),
  z.object({ t0: finite, type: z.literal("ping") }),
  z.object({ handoff: handoffSchema, to: z.uuid(), type: z.literal("handoff") }),
  z.object({ seq, to: z.uuid(), type: z.literal("handoff-ack") }),
  z.object({ seq, type: z.literal("take-ball") }),
]);

const roomDeviceSchema = deviceSchema.extend({ holdsBall: z.boolean() });

const serverMessageSchema = z.discriminatedUnion("type", [
  z.object({ devices: z.array(roomDeviceSchema), type: z.literal("room") }),
  z.object({ serverTime: finite, t0: finite, type: z.literal("pong") }),
  z.object({ from: z.uuid(), handoff: handoffSchema, type: z.literal("handoff") }),
  z.object({ from: z.uuid(), seq, type: z.literal("handoff-ack") }),
  z.object({ by: z.uuid(), seq, type: z.literal("ball-taken") }),
]);

export type Pose = z.infer<typeof poseSchema>;
export type Device = z.infer<typeof deviceSchema>;
export type RoomDevice = z.infer<typeof roomDeviceSchema>;
export type Ball = z.infer<typeof ballSchema>;
export type Handoff = z.infer<typeof handoffSchema>;
export type ClientMessage = z.infer<typeof clientMessageSchema>;
export type ServerMessage = z.infer<typeof serverMessageSchema>;

const parseJson = (raw: string): unknown => {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
};

export const parseClientMessage = (raw: string): ClientMessage | undefined =>
  clientMessageSchema.safeParse(parseJson(raw)).data;

export const parseServerMessage = (raw: string): ServerMessage | undefined =>
  serverMessageSchema.safeParse(parseJson(raw)).data;

export const parsePose = (raw: string): Pose | undefined =>
  poseSchema.safeParse(parseJson(raw)).data;
