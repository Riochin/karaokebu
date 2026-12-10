import { hc } from "hono/client";

import type { AppType } from "backend";

type Client = ReturnType<typeof hc<AppType>>;

let client: Client | null = null;

// Backend への fetch は worker から差し込む (frontend は backend の実装に依存しない)
export const configureApi = (fetch: typeof globalThis.fetch) => {
  client = hc<AppType>("http://localhost", { fetch });
};

export const api = (): Client => {
  if (!client) {
    throw new Error("API client is not configured. Call configureApi first.");
  }
  return client;
};
