import { Hono } from "hono";
import { z } from "zod";

import { validator } from "#/lib/validator.ts";
import { puzzlesRoute } from "#/routes/puzzles.ts";
import { roomsRoute } from "#/routes/rooms.ts";
import { songsRoute } from "#/routes/songs.ts";
import { streamsRoute } from "#/routes/streams.ts";

import type { AppBindings } from "#/lib/bindings.ts";

const helloQuery = z.object({ name: z.string().min(1) });

const app = new Hono<{ Bindings: AppBindings }>()
  .basePath("/api")
  .get("/hello", validator("query", helloQuery), (c) => {
    const { name } = c.req.valid("query");
    return c.json({ message: `Hello ${name}!` });
  })
  .route("/puzzles", puzzlesRoute)
  .route("/rooms", roomsRoute)
  .route("/songs", songsRoute)
  .route("/streams", streamsRoute);

export type AppType = typeof app;
export type { AppBindings, RoomGateway } from "#/lib/bindings.ts";

export default app;
