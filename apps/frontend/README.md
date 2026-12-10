# frontend

React Router (Framework モード, SSR) の画面。単体ではビルド・デプロイせず、`apps/worker/` の Vite (`@react-router/dev/vite` + `@cloudflare/vite-plugin`) がこの `app/` をビルドして配信する。React Router の設定 (`react-router.config.ts`) と typegen の出力 (`.react-router/`) は `apps/worker/` 側にある。

- ルート定義: `app/routes.ts`、ルートモジュール: `app/routes/`、レイアウト: `app/root.tsx`
- SSR エントリ: `app/entry.server.tsx`
- backend の API 呼び出し: loader / action で `context.get(apiContext)` (`app/lib/api.ts`)。クライアントは worker が `RouterContextProvider` に入れる
