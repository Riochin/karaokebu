import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { z } from "zod";

// RPC の型推論を効かせるため、ルートはメソッドチェーンで定義する
const app = new Hono()
  .basePath("/api")
  .get(
    "/hello",
    zValidator("query", z.object({ name: z.string().min(1) })),
    (c) => {
      const { name } = c.req.valid("query");
      return c.json({ message: `Hello ${name}!` });
    },
  );

export type AppType = typeof app;

export default app;
