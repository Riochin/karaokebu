import { defineConfig } from "cf/config";

import * as entrypoint from "./src/worker.ts" with { type: "cf-worker" };

// KARAOKEBU_ENV=production のときだけ本番 Worker になり、それ以外は dev Worker。
// React Router のビルドは cf の --mode に対応していないため環境変数で切り替える
const isProduction = process.env.KARAOKEBU_ENV === "production";

export default defineConfig(() => ({
  worker: {
    compatibilityDate: "2026-12-07",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint,
    env: {
      // Declare bindings here with `import { bindings, defineConfig } from 'cf/config'`.
      // MY_KV: bindings.kv(),
      // MY_DB: bindings.d1(),
    },
    name: isProduction ? "karaokebu" : "karaokebu-dev",
  },
}));
