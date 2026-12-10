---
name: add-api-route
description: backend (Hono on Cloudflare Workers) に API ルートを追加し、zod + zValidator でバリデーションして、frontend (RSC) から Hono RPC で型付きで呼び出す手順。API エンドポイントの追加・変更、リクエストのバリデーション、frontend からの API 呼び出しを行うときに使う。
---

# API ルートの追加 (zod + zValidator + Hono RPC)

## 構成

- `backend/src/index.ts`: Hono アプリ本体。`export type AppType` と `export default app`
- `backend/src/client.ts`: `AppType` と `hcWithType` を export。`backend/package.json` の `exports["./client"]` で公開
- `frontend/src/lib/api.ts`: `hcWithType` で作った RPC クライアント `api`(接続先は `VITE_API_URL`、既定 `http://localhost:8787`)

## 1. backend にルートを追加する

- ルートは **必ずメソッドチェーン** で定義する。`app.get(...)` を別の文で書くと `AppType` に型が乗らず、RPC の型推論が効かない
- 入力は `zValidator(target, schema)` で検証し、ハンドラでは `c.req.valid(target)` で受け取る(`target` は `"query" | "json" | "param" | "form" | "header"`)
- レスポンスは `c.json(...)` で返す(`c.text` だと RPC 側で型が付かない)。ステータスを変える場合は `c.json(body, 404)` のように明示すると、クライアントで `res.status` ごとに型が分かれる

```ts
import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { z } from "zod";

const app = new Hono()
  .get(
    "/hello",
    zValidator("query", z.object({ name: z.string().min(1) })),
    (c) => {
      const { name } = c.req.valid("query");
      return c.json({ message: `Hello ${name}!` });
    },
  )
  .post(
    "/songs",
    zValidator("json", z.object({ title: z.string().min(1) })),
    (c) => {
      const { title } = c.req.valid("json");
      return c.json({ title }, 201);
    },
  );

export type AppType = typeof app;
export default app;
```

ルートが増えてファイルを分ける場合は、サブアプリもチェーンで作り `app.route("/songs", songs)` もチェーンでつなぐ。

バインディング (KV / D1 / R2 など) は `backend/cloudflare.config.ts` に宣言し、`pnpm --filter backend typecheck` で生成される `Env` 型を `new Hono<{ Bindings: Env }>()` に渡す。型を手書きしない(詳細は `backend/AGENTS.md`)。

## 2. frontend から呼ぶ

サーバーコンポーネント (async 関数) から `api` を直接呼ぶ。

```tsx
import { api } from "./lib/api.ts";

async function Hello() {
  const res = await api.hello.$get({ query: { name: "karaokebu" } });
  if (!res.ok) return <p>API error: {res.status}</p>;
  const { message } = await res.json();
  return <h1>{message}</h1>;
}
```

- パスは `api.songs.$post({ json: {...} })`、パスパラメータは `api.songs[":id"].$get({ param: { id } })`
- サーバー側 (RSC) からの呼び出しなので CORS は不要。クライアントコンポーネント (`"use client"`) からブラウザで直接呼ぶ場合は、backend に `hono/cors` の設定が必要

## 3. 確認

```sh
pnpm lint
pnpm --filter backend typecheck
pnpm --filter frontend typecheck   # RPC の型が frontend まで届いているかの確認
cd backend && npx hono request '/hello?name=x'   # dev サーバーなしでルートを叩ける
```

バリデーションの確認は、正常な入力で 200 系、不正な入力で 400 になることを `hono request` で見る。
