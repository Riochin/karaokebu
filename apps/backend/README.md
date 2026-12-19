# backend

`/api/*` を担当する Hono アプリと、パズルの Durable Object `PuzzleRoom`。DO は worker が `ctx.exports.PuzzleRoom` を env の `PUZZLE_ROOM` として渡し、ルートから `c.env.PUZZLE_ROOM.getByName(roomId)` で呼ぶ。単体ではデプロイせず、`apps/worker/` が import して配信する。ルートの追加方法と Zod の書き方は `.claude/skills/add-api-route/SKILL.md` を参照する。

| 場所                                  | 置くもの                                                                                                                                                                                                      |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/routes/<name>/index.ts`          | Hono のサブアプリ。入力の検証と、usecase の結果をレスポンスにすることだけをする                                                                                                                               |
| `src/routes/<name>/schema.ts`         | リクエストの zod スキーマ (`xxxRequest`、対象が分かれるときは `xxxRequestHeader` など) とレスポンスの型 (`XxxResponse`)。`index.ts` では `zValidator` で検証し、`c.json(body satisfies XxxResponse)` で当てる |
| `src/server/<domain>/domain/`         | ドメインの型・スキーマと、保存先に依存しない純粋な処理 (`puzzle/domain/game.ts` など)                                                                                                                         |
| `src/server/<domain>/usecases/*.ts`   | 1 ファイル 1 操作の処理本体。`class StartGameUsecase` のようにクラスにし、依存 (`usecases/room.ts` の `Room` など) をコンストラクタで受け取って `execute()` で実行する                                        |
| `src/server/<domain>/infrastructure/` | 保存先と接続の実装。パズルは Durable Object `PuzzleRoom` (`infrastructure/room/`) が WebSocket の受信と保存を受け持ち、usecase を呼ぶ                                                                         |

```sh
pnpm --filter backend typecheck
pnpm --filter backend test
```

dev サーバーを立てずにルートを叩くには、このディレクトリで `app.request` を呼ぶ。第 2 引数に JSON を渡すと POST になる。`npx hono request` は subpath imports (`#/...`) を解決できないので使えない。

```sh
node --input-type=module -e 'import app from "#/index.ts"; const [path, body] = process.argv.slice(1); const res = await app.request(path, body ? { method: "POST", headers: { "content-type": "application/json" }, body } : {}); console.log(res.status, await res.text());' '/api/hello?name=x'
```
