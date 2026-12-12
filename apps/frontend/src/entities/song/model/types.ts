import type { ApiClient } from "#/shared/api/index.ts";

import type { InferResponseType } from "hono/client";

export type Song = InferResponseType<ApiClient["api"]["songs"][":id"]["$get"], 200>;

export type SongInputErrors = Extract<
  InferResponseType<ApiClient["api"]["songs"]["$post"], 400>,
  { issues: unknown }
>["issues"];
