import { hc } from "hono/client";
import { createContext } from "react-router";

import type { AppType } from "backend";

const createApiClient = (fetch: typeof globalThis.fetch) =>
  hc<AppType>("http://localhost", { fetch });

type ApiClient = ReturnType<typeof createApiClient>;

// Worker が backend を直接呼ぶクライアントを入れ、loader / action から context.get(apiContext) で使う
const apiContext = createContext<ApiClient>();

export { apiContext, createApiClient };
export type { ApiClient };
