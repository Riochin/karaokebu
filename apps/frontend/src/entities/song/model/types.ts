import type { ApiClient } from "#/shared/api/index.ts";

import type { InferResponseType } from "hono/client";

// 型は backend のレスポンスから導出し、手書きで二重定義しない
export type Song = InferResponseType<ApiClient["api"]["songs"][":id"]["$get"], 200>;

export type SongInputErrors = Extract<
  InferResponseType<ApiClient["api"]["songs"]["$post"], 400>,
  { issues: unknown }
>["issues"];
