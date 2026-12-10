import api from "backend";
import { apiContext, createApiClient } from "frontend";
import { createRequestHandler, RouterContextProvider } from "react-router";

const handleRequest = createRequestHandler(
  async () => {
    const build = await import("virtual:react-router/server-build");
    return build;
  },
  import.meta.env.MODE,
);

export default {
  async fetch(request, env, ctx) {
    if (new URL(request.url).pathname.startsWith("/api/")) {
      const res = await api.fetch(request, env, ctx);
      return res;
    }
    const context = new RouterContextProvider();
    // Loader からの API 呼び出しはネットワークを経由せず backend を直接呼ぶ
    context.set(
      apiContext,
      createApiClient(async (input, init) => {
        const res = await api.fetch(new Request(input, init), env, ctx);
        return res;
      }),
    );
    const res = await handleRequest(request, context);
    return res;
  },
} satisfies ExportedHandler<Env>;
