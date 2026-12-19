import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";

import {
  roomRequest,
  type UpgradeRequiredResponse,
  uploadImageRequestHeader,
} from "#/routes/puzzles/schema.ts";

import type { AppBindings } from "#/lib/bindings.ts";

export const puzzlesRoute = new Hono<{ Bindings: AppBindings }>()
  .get("/:roomId/ws", zValidator("param", roomRequest), async (c) => {
    if (c.req.header("Upgrade")?.toLowerCase() !== "websocket") {
      return c.json({ error: "Expected WebSocket upgrade" } satisfies UpgradeRequiredResponse, 426);
    }
    const res = await c.env.PUZZLE_ROOM.getByName(c.req.valid("param").roomId).fetch(c.req.raw);
    return res;
  })
  .get("/:roomId/image", zValidator("param", roomRequest), async (c) => {
    const res = await c.env.PUZZLE_ROOM.getByName(c.req.valid("param").roomId).fetch(c.req.raw);
    return res;
  })
  .put(
    "/:roomId/image",
    zValidator("param", roomRequest),
    zValidator("header", uploadImageRequestHeader),
    async (c) => {
      const res = await c.env.PUZZLE_ROOM.getByName(c.req.valid("param").roomId).fetch(c.req.raw);
      return res;
    },
  );
