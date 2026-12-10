# backend

`/api/*` を担当する Hono アプリ。単体ではデプロイせず、`apps/worker/` が import して配信する。

```sh
pnpm --filter backend typecheck
cd apps/backend && npx hono request '/api/hello?name=x'
```
