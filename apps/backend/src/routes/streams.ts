import { Hono } from "hono";
import { roomIdSchema } from "room-protocol";
import { z } from "zod";

import { matchesSecret } from "#/lib/secret.ts";
import { validator } from "#/lib/validator.ts";

import type { AppBindings } from "#/lib/bindings.ts";

const streamParam = z.object({ streamId: roomIdSchema });

const publishInput = z.object({ publishKey: z.string().min(1).max(256) });

export const streamsRoute = new Hono<{ Bindings: AppBindings }>()
  .post(
    "/:streamId/relay/publish",
    validator("param", streamParam),
    validator("json", publishInput),
    async (c) => {
      c.header("Cache-Control", "no-store");
      const { streamId } = c.req.valid("param");
      const { publishKey } = c.req.valid("json");
      if (!(await matchesSecret(publishKey, c.env.STREAM_PUBLISH_KEY))) {
        return c.json({ error: "Invalid publish key" }, 403);
      }
      try {
        const url = await c.env.STREAM_RELAYS.publishUrl(streamId);
        return c.json({ url });
      } catch (error) {
        console.error("Failed to prepare the MoQ relay", error);
        return c.json({ error: "Relay unavailable" }, 502);
      }
    },
  )
  .get("/:streamId/relay/subscribe", validator("param", streamParam), async (c) => {
    c.header("Cache-Control", "no-store");
    const url = await c.env.STREAM_RELAYS.subscribeUrl(c.req.valid("param").streamId);
    if (!url) {
      return c.json({ error: "Stream has not started" }, 404);
    }
    return c.json({ url });
  });
