import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { z } from "zod";

import { puzzlesRoute } from "#/routes/puzzles/index.ts";

import type { AppBindings } from "#/lib/bindings.ts";

const helloQuery = z.object({ name: z.string().min(1) });

const app = new Hono<{ Bindings: AppBindings }>()
  .basePath("/api")
  .get("/hello", zValidator("query", helloQuery), (c) => {
    const { name } = c.req.valid("query");
    return c.json({ message: `Hello ${name}!` });
  })
  .route("/puzzles", puzzlesRoute);

export type AppType = typeof app;
export type { AppBindings } from "#/lib/bindings.ts";

export default app;
