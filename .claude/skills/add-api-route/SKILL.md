---
name: add-api-route
description: backend (Hono) に /api 配下のルートを追加し、zod + zValidator でバリデーションして、frontend (RSC) から Hono RPC で型付きで呼び出す手順。API エンドポイントの追加・変更、リクエストのバリデーション、frontend からの API 呼び出しを行うときに使う。
---

# API ルートの追加 (zod + zValidator + Hono RPC)

## 構成

- `apps/backend/src/index.ts`: Hono アプリ本体 (`basePath("/api")`)。`export type AppType` と `export default app`
- `apps/frontend/src/lib/api.ts`: `api()` で RPC クライアントを返す。frontend は backend を **`import type { AppType }` でしか参照できない** (Oxlint で強制)
- `apps/worker/src/worker.ts`: `/api/*` を backend に、それ以外を frontend (RSC) に振り分ける。RSC からの API 呼び出し用に、backend を直接呼ぶ fetch を `createHandler({ apiFetch })` で frontend に差し込む (ネットワークを経由しない)

## 1. backend にルートを追加する

- ルートは **必ずメソッドチェーン** で定義する。`app.get(...)` を別の文で書くと `AppType` に型が乗らず、RPC の型推論が効かない
- 入力は `zValidator(target, schema)` で検証し、ハンドラでは `c.req.valid(target)` で受け取る (`target` は `"query" | "json" | "param" | "form" | "header"`)
- レスポンスは `c.json(...)` で返す (`c.text` だと RPC 側で型が付かない)。ステータスを変える場合は `c.json(body, 404)` のように明示すると、クライアントで `res.status` ごとに型が分かれる

```ts
const app = new Hono()
  .basePath("/api")
  .get("/hello", zValidator("query", z.object({ name: z.string().min(1) })), (c) =>
    c.json({ message: `Hello ${c.req.valid("query").name}!` }),
  )
  .post("/songs", zValidator("json", z.object({ title: z.string().min(1) })), (c) =>
    c.json({ title: c.req.valid("json").title }, 201),
  );

export type AppType = typeof app;
export default app;
```

ファイルを分ける場合は、サブアプリもチェーンで作り `.route("/songs", songs)` もチェーンでつなぐ。

バインディング (KV / D1 / R2 など) は `apps/worker/cloudflare.config.ts` に宣言し、`pnpm --filter worker typecheck` で生成される `Env` 型を使う。型を手書きしない。

## 2. frontend から呼ぶ

サーバーコンポーネント (async 関数) から `api()` を呼ぶ。パスには basePath の `/api` が付く。

```tsx
import { api } from "#/lib/api.ts";

export const Hello = async () => {
  const res = await api().api.hello.$get({ query: { name: "karaokebu" } });
  if (!res.ok) {
    return <p>API error: {res.status}</p>;
  }
  const { message } = await res.json();
  return <h1>{message}</h1>;
};
```

- POST は `api().api.songs.$post({ json: {...} })`、パスパラメータは `api().api.songs[":id"].$get({ param: { id } })`
- backend の値 (関数・スキーマなど) を frontend から import しない。共有したいものは `packages/*` に切り出す

## 3. 確認

```sh
pnpm lint                                   # frontend / backend の依存境界もチェックされる
pnpm --filter backend typecheck
pnpm --filter frontend typecheck            # RPC の型が frontend まで届いているか
cd apps/backend && npx hono request '/api/hello?name=x'   # dev サーバーなしでルートを叩ける
```

バリデーションは、正常な入力で 200 系、不正な入力で 400 になることを `hono request` で確認する。
