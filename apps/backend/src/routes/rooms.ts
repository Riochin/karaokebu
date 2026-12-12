import { Hono } from "hono";
import { roomIdSchema } from "room-protocol";
import { z } from "zod";

import { validator } from "#/lib/validator.ts";

import type { AppBindings } from "#/lib/bindings.ts";

const roomParam = z.object({ roomId: roomIdSchema });

export const roomsRoute = new Hono<{ Bindings: AppBindings }>().get(
  "/:roomId/ws",
  validator("param", roomParam),
  async (c) => {
    if (c.req.header("Upgrade")?.toLowerCase() !== "websocket") {
      return c.json({ error: "Expected WebSocket upgrade" }, 426);
    }
    const { roomId } = c.req.valid("param");
    const res = await c.env.ROOMS.connect(roomId, c.req.raw);
    return res;
  },
);
