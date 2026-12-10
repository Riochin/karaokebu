import rsc from "./framework/entry.rsc.tsx";
import { configureApi } from "./lib/api.ts";

export type HandlerOptions = {
  // Backend の /api/* を呼び出す fetch
  apiFetch: typeof globalThis.fetch;
};

export const createHandler = ({ apiFetch }: HandlerOptions) => {
  configureApi(apiFetch);
  return rsc.fetch;
};
