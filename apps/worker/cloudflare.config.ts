import { defineConfig } from "cf/config";

import * as entrypoint from "./src/worker.ts" with { type: "cf-worker" };

// Production モード (cf build / cf deploy の既定) のときだけ本番 Worker になる。
// それ以外 (--mode dev、ローカルの cf dev など) は dev Worker
export default defineConfig(({ mode }) => ({
  worker: {
    compatibilityDate: "2026-12-07",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint,
    env: {
      // Declare bindings here with `import { bindings, defineConfig } from 'cf/config'`.
      // MY_KV: bindings.kv(),
      // MY_DB: bindings.d1(),
    },
    name: mode === "production" ? "karaokebu" : "karaokebu-dev",
  },
}));
