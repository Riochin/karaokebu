import { cloudflare } from "@cloudflare/vite-plugin";
import { reactRouter } from "@react-router/dev/vite";
import { defineConfig } from "vite";

export default defineConfig({
  // アプリが Vite のルート (apps/worker) の外にあり依存の自動検出が効かないため、走査対象を明示する
  optimizeDeps: {
    entries: ["../frontend/src/app/**/*.tsx"],
  },
  plugins: [cloudflare({ viteEnvironment: { name: "ssr" } }), reactRouter()],
});
