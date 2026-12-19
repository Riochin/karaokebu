import { defineMiddleware } from "hono/handler";
import { routePath } from "hono/route";

export const accessLog = defineMiddleware(async (c, next) => {
  const startedAt = performance.now();
  await next();
  const entry = {
    durationMs: Math.round(performance.now() - startedAt),
    event: "api_request",
    method: c.req.method,
    route: routePath(c, -1),
    status: c.res.status,
  };
  // oxlint-disable-next-line no-console -- アクセスログは info レベルで出す
  console.log(JSON.stringify(entry));
});
