import { cloudflare } from "@cloudflare/vite-plugin";
import react from "@vitejs/plugin-react";
import rsc from "@vitejs/plugin-rsc";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    // Worker を rsc 環境として動かし、ssr 環境も同じ Worker 内で読み込む
    cloudflare({
      viteEnvironment: { childEnvironments: ["ssr"], name: "rsc" },
    }),
    rsc({
      entries: {
        client: "frontend/entry.browser",
        rsc: "./src/worker.ts",
        ssr: "frontend/entry.ssr",
      },
      serverHandler: false,
    }),
    react(),
  ],
});
