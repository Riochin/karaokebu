# frontend

React Server Components (`@vitejs/plugin-rsc`) の画面。単体ではビルド・デプロイせず、`apps/worker/` が import して配信する。

- 画面: `src/root.tsx`
- RSC / SSR / ブラウザの各エントリ: `src/framework/`
- backend の API 呼び出し: `src/lib/api.ts` の `api()`(fetch は worker から `createHandler({ apiFetch })` で差し込まれる)
