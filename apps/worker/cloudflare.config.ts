import { bindings, defineConfig, exports } from "cf/config";

import * as entrypoint from "#/worker.ts" with { type: "cf-worker" };

const isProduction = process.env.KARAOKEBU_ENV === "production";

export default defineConfig(() => ({
  worker: {
    compatibilityDate: "2026-12-07",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint,
    env: {
      CLOUDFLARE_ACCOUNT_ID: bindings.secret(),
      CLOUDFLARE_MOQ_API_TOKEN: bindings.secret(),
      STREAM_PUBLISH_KEY: bindings.secret(),
    },
    exports: {
      PuzzleRoom: exports.durableObject({ storage: "sqlite" }),
      Room: exports.durableObject({ storage: "sqlite" }),
      StreamRelay: exports.durableObject({ storage: "sqlite" }),
    },
    name: isProduction ? "karaokebu" : "karaokebu-dev",
  },
}));
