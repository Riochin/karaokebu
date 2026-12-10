import { hc } from "hono/client";
import type { AppType } from "./index.ts";

export type { AppType };

// 型計算をビルド時に済ませておくためのヘルパー
// https://hono.dev/docs/guides/rpc#compile-your-code-before-using-it-recommended
export type Client = ReturnType<typeof hc<AppType>>;

export const hcWithType = (...args: Parameters<typeof hc>): Client =>
  hc<AppType>(...args);
