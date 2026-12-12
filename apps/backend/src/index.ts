import { Hono } from "hono";
import { z } from "zod";

import { validator } from "#/lib/validator.ts";
import { songsRoute } from "#/routes/songs.ts";

const helloQuery = z.object({ name: z.string().min(1) });

// RPC の型推論を効かせるため、ルートはメソッドチェーンで定義する
const app = new Hono()
  .basePath("/api")
  .get("/hello", validator("query", helloQuery), (c) => {
    const { name } = c.req.valid("query");
    return c.json({ message: `Hello ${name}!` });
  })
  .route("/songs", songsRoute);

export type AppType = typeof app;

export default app;
