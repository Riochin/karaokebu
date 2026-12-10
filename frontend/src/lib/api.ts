import type { AppType } from "backend";
import { hc } from "hono/client";

type Client = ReturnType<typeof hc<AppType>>;

let client: Client | undefined;

// backend への fetch は worker から差し込む (frontend は backend の実装に依存しない)
export function configureApi(fetch: typeof globalThis.fetch) {
  client = hc<AppType>("http://localhost", { fetch });
}

export function api(): Client {
  if (!client) {
    throw new Error("API client is not configured. Call configureApi first.");
  }
  return client;
}
