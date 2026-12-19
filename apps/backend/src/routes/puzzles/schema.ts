import { PUZZLE_LIMITS, roomIdSchema } from "websocket-contract";
import { z } from "zod";

export const roomRequest = z.object({ roomId: roomIdSchema });

export const uploadImageRequestHeader = z.object({
  "content-length": z.coerce.number().int().positive().max(PUZZLE_LIMITS.imageBytes),
  "x-puzzle-secret": z.string().min(16).max(128),
});

export type UpgradeRequiredResponse = { error: "Expected WebSocket upgrade" };

export type GetRoomResponse = { roomId: string };

export type RoomNotFoundResponse = { error: "Room not found" };
