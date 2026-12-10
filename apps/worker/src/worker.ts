import api from "backend";
import { createHandler } from "frontend";

export default {
  async fetch(request, env, ctx) {
    const rsc = createHandler({
      // RSC からの API 呼び出しはネットワークを経由せず backend を直接呼ぶ
      apiFetch: async (input, init) => {
        const res = await api.fetch(new Request(input, init), env, ctx);
        return res;
      },
    });
    const res = new URL(request.url).pathname.startsWith("/api/")
      ? await api.fetch(request, env, ctx)
      : await rsc(request);
    return res;
  },
} satisfies ExportedHandler<Env>;
