import api from "backend";
import { createHandler } from "frontend";

export default {
  fetch(request, env, ctx) {
    const rsc = createHandler({
      // RSC からの API 呼び出しはネットワークを経由せず backend を直接呼ぶ
      apiFetch: async (input, init) =>
        api.fetch(new Request(input, init), env, ctx),
    });
    return new URL(request.url).pathname.startsWith("/api/")
      ? api.fetch(request, env, ctx)
      : rsc(request);
  },
} satisfies ExportedHandler<Env>;
