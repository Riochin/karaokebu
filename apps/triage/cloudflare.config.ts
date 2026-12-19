import { bindings, defineConfig, exports } from "cf/config";

import * as entrypoint from "#/worker.ts" with { type: "cf-worker" };

export default defineConfig(() => ({
  worker: {
    compatibilityDate: "2026-12-07",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint,
    env: {
      ALERT_WEBHOOK_TOKEN: bindings.secret(),
      ANTHROPIC_API_KEY: bindings.secret(),
      ANTHROPIC_WEBHOOK_SIGNING_KEY: bindings.secret(),
      DISCORD_APPLICATION_ID: bindings.secret(),
      DISCORD_BOT_TOKEN: bindings.secret(),
      DISCORD_CHANNEL_ID: bindings.secret(),
      DISCORD_GUILD_ID: bindings.secret(),
      DISCORD_PUBLIC_KEY: bindings.secret(),
    },
    exports: {
      Directory: exports.durableObject({ storage: "sqlite" }),
    },
    name: "karaokebu-triage",
    observability: { enabled: true, logs: { enabled: true } },
    workersDev: true,
  },
}));
