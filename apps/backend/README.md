# backend

`/api/*` を担当する Hono アプリと、パズルの Durable Object `PuzzleRoom` (`src/puzzle/`)。DO は worker が `ctx.exports.PuzzleRoom` を env の `PUZZLE_ROOM` として渡し、ルートから `c.env.PUZZLE_ROOM.getByName(roomId)` で呼ぶ。単体ではデプロイせず、`apps/worker/` が import して配信する。ルートの追加方法と Zod の書き方は `.claude/skills/add-api-route/SKILL.md` を参照する。

```sh
pnpm --filter backend typecheck
pnpm --filter backend test
```

dev サーバーを立てずにルートを叩くには、このディレクトリで `app.request` を呼ぶ。第 2 引数に JSON を渡すと POST になる。`npx hono request` は subpath imports (`#/...`) を解決できないので使えない。

```sh
node --input-type=module -e 'import app from "#/index.ts"; const [path, body] = process.argv.slice(1); const res = await app.request(path, body ? { method: "POST", headers: { "content-type": "application/json" }, body } : {}); console.log(res.status, await res.text());' '/api/hello?name=x'
```
