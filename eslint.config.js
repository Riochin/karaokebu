import js from "@eslint/js";
import eslintConfigPrettier from "eslint-config-prettier/flat";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores([
    "**/dist/**",
    "**/node_modules/**",
    "**/.cloudflare/**",
    "**/.wrangler/**",
  ]),
  {
    files: ["**/*.{js,mjs,cjs,ts,mts,cts,tsx}"],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    languageOptions: {
      globals: { ...globals.node },
    },
  },
  {
    files: ["apps/frontend/**/*.{ts,tsx}"],
    extends: [reactHooks.configs.flat["recommended-latest"]],
    languageOptions: {
      globals: { ...globals.browser },
    },
  },
  // frontend と backend は AppType (型) 以外で依存させない。両者をつなぐのは worker だけ
  {
    files: ["apps/frontend/**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "backend",
              allowImportNames: ["AppType"],
              message:
                'frontend から backend は `import type { AppType } from "backend"` のみ許可。',
            },
          ],
          patterns: [
            {
              group: ["backend/*", "**/backend/**", "worker", "**/worker/**"],
              message:
                "frontend から backend の内部や worker は import できない。",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["apps/backend/**/*.ts"],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["frontend", "frontend/*", "**/frontend/**"],
              message: "backend から frontend は import できない。",
            },
            {
              group: ["worker", "**/worker/**"],
              message: "backend から worker は import できない。",
            },
          ],
        },
      ],
    },
  },
  eslintConfigPrettier,
]);
