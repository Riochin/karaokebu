# backend

`/api/*` を担当する Hono アプリ。単体ではデプロイせず、`worker/` が import して配信する。

```sh
pnpm --filter backend typecheck
cd backend && npx hono request '/api/hello?name=x'
```
