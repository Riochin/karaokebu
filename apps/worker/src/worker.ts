import api, { type AppBindings } from "backend";
import { apiContext, createApiClient } from "frontend";
import { createRequestHandler, RouterContextProvider } from "react-router";

export { PuzzleRoom } from "#/puzzle/puzzle-room.ts";
export { Room } from "#/room/room.ts";
export { StreamRelay } from "#/stream/stream-relay.ts";

const handleRequest = createRequestHandler(
  async () => {
    const build = await import("virtual:react-router/server-build");
    return build;
  },
  import.meta.env.MODE,
);

const apiBindings = (env: Env, ctx: ExecutionContext): AppBindings => ({
  PUZZLES: {
    forward: async (roomId, request) => {
      const res = await ctx.exports.PuzzleRoom.getByName(roomId).fetch(request);
      return res;
    },
  },
  ROOMS: {
    connect: async (roomId, request) => {
      const res = await ctx.exports.Room.getByName(roomId).fetch(request);
      return res;
    },
  },
  STREAM_PUBLISH_KEY: env.STREAM_PUBLISH_KEY,
  STREAM_RELAYS: {
    publishUrl: async (streamId) => {
      const url = await ctx.exports.StreamRelay.getByName(streamId).publishUrl(streamId);
      return url;
    },
    subscribeUrl: async (streamId) => {
      const url = await ctx.exports.StreamRelay.getByName(streamId).subscribeUrl();
      return url;
    },
  },
});

export default {
  async fetch(request, env, ctx) {
    const bindings = apiBindings(env, ctx);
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
