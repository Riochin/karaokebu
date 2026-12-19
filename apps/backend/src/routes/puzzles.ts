import { Hono } from "hono";
import { PUZZLE_LIMITS, roomIdSchema } from "websocket-contract";
import { z } from "zod";

import { validator } from "#/lib/validator.ts";

import type { AppBindings } from "#/lib/bindings.ts";

const roomParam = z.object({ roomId: roomIdSchema });

const uploadHeaders = (maxBytes: number) =>
  z.object({
    "content-length": z.coerce.number().int().positive().max(maxBytes),
    "x-puzzle-secret": z.string().min(16).max(128),
  });

export const puzzlesRoute = new Hono<{ Bindings: AppBindings }>()
  .get("/:roomId/ws", validator("param", roomParam), async (c) => {
    if (c.req.header("Upgrade")?.toLowerCase() !== "websocket") {
      return c.json({ error: "Expected WebSocket upgrade" }, 426);
    }
    const res = await c.env.PUZZLE_ROOM.getByName(c.req.valid("param").roomId).fetch(c.req.raw);
    return res;
  })
  .get("/:roomId/image", validator("param", roomParam), async (c) => {
    const res = await c.env.PUZZLE_ROOM.getByName(c.req.valid("param").roomId).fetch(c.req.raw);
    return res;
  })
  .put(
    "/:roomId/image",
    validator("param", roomParam),
    validator("header", uploadHeaders(PUZZLE_LIMITS.imageBytes)),
    async (c) => {
      const res = await c.env.PUZZLE_ROOM.getByName(c.req.valid("param").roomId).fetch(c.req.raw);
      return res;
    },
  )
  .get("/:roomId/video", validator("param", roomParam), async (c) => {
    const res = await c.env.PUZZLE_ROOM.getByName(c.req.valid("param").roomId).fetch(c.req.raw);
    return res;
  })
  .put(
    "/:roomId/video",
    validator("param", roomParam),
    validator("header", uploadHeaders(PUZZLE_LIMITS.videoBytes)),
    async (c) => {
      const res = await c.env.PUZZLE_ROOM.getByName(c.req.valid("param").roomId).fetch(c.req.raw);
      return res;
    },
  );
