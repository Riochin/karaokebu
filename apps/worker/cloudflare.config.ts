import { defineConfig, exports } from "cf/config";

import * as entrypoint from "#/worker.ts" with { type: "cf-worker" };

const isProduction = process.env.KARAOKEBU_ENV === "production";

export default defineConfig(() => ({
  worker: {
    compatibilityDate: "2026-12-07",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint,
    env: {},
    exports: {
      PuzzleRoom: exports.durableObject({ storage: "sqlite" }),
      Room: exports.durableObject({ storage: "sqlite" }),
    },
    name: isProduction ? "karaokebu" : "karaokebu-dev",
  },
}));
