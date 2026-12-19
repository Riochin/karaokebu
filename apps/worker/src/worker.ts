import api, { type AppBindings } from "backend";
import { apiContext, createApiClient } from "frontend";
import { createRequestHandler, RouterContextProvider } from "react-router";

export { PuzzleRoom } from "backend/puzzle-room";

const handleRequest = createRequestHandler(
  async () => {
    const build = await import("virtual:react-router/server-build");
    return build;
  },
  import.meta.env.MODE,
);

export default {
  async fetch(request, _env, ctx) {
    const bindings: AppBindings = { PUZZLE_ROOM: ctx.exports.PuzzleRoom };
    if (new URL(request.url).pathname.startsWith("/api/")) {
      const res = await api.fetch(request, bindings, ctx);
      return res;
    }
    const context = new RouterContextProvider();
    context.set(
      apiContext,
      createApiClient(async (input, init) => {
        const res = await api.fetch(new Request(input, init), bindings, ctx);
        return res;
      }),
    );
    const res = await handleRequest(request, context);
    return res;
  },
} satisfies ExportedHandler<Env>;
