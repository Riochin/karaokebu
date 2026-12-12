import { defineConfig } from "cf/config";

import * as entrypoint from "#/worker.ts" with { type: "cf-worker" };

const isProduction = process.env.KARAOKEBU_ENV === "production";

export default defineConfig(() => ({
  worker: {
    compatibilityDate: "2026-12-07",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint,
    env: {},
    name: isProduction ? "karaokebu" : "karaokebu-dev",
  },
}));
