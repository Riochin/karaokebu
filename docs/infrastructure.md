# インフラ構成

本番も開発も、Cloudflare Workers の 1 つの Worker で動く。ページ (React Router の SSR) と API (Hono) を同じ Worker が返し、部屋ごとの状態はリアルタイム接続ごと Durable Object が持つ。D1・KV・R2 などのバインディングや外部のサーバーは使っていない。

## リクエストの流れ

```mermaid
flowchart LR
  subgraph clients["端末 (ブラウザ)"]
    tile["タイル端末<br/>/rooms/:id · /puzzles/:id"]
    admin["管理画面<br/>/puzzles/:id/admin"]
    other["そのほかのページ<br/>/ · /songs · /proto"]
  end

  subgraph worker["Worker: karaokebu / karaokebu-dev"]
    fetch["fetch()<br/>パスで振り分け"]
    ssr["React Router (SSR)<br/>apps/frontend"]
    api["Hono API<br/>apps/backend"]
    fetch -- "それ以外" --> ssr
    fetch -- "/api/*" --> api
    ssr -- "Hono RPC (同じプロセス内)" --> api
  end

  subgraph dos["Durable Objects (SQLite)"]
    room["Room<br/>最大 32 接続<br/>時刻同期・ボールの受け渡し"]
    puzzle["PuzzleRoom<br/>タイル 2〜10 台・最大 24 接続<br/>パズル画像・alarm で判定"]
  end

  tile -- "HTTPS + WSS" --> fetch
  admin -- "HTTPS + WSS" --> fetch
  other -- "HTTPS" --> fetch
  api -- "getByName(roomId)<br/>/api/rooms/:id/ws" --> room
  api -- "getByName(roomId)<br/>/api/puzzles/:id/ws · image" --> puzzle
```

- 入口は `apps/worker/src/worker.ts` の 1 つの `fetch`。`/api/` で始まるパスは Hono に、それ以外は React Router に渡す
- SSR の loader / action が API を呼ぶときは HTTP を通らず、同じ Worker の中で `api.fetch` を直接呼ぶ
- 部屋 ID ごとに Durable Object が 1 つ立つ (`getByName(roomId)`)。WebSocket は DO が受けて Hibernation で保持する
- メッセージの型と zod スキーマは `packages/room-protocol` と `packages/tiling-puzzle` にあり、frontend と worker で共有する
- 設定は `apps/worker/cloudflare.config.ts`。`KARAOKEBU_ENV=production` のときだけ Worker 名が `karaokebu` になる

### Durable Objects

| DO           | 持つもの                                                                      | 主な処理                                                                     |
| ------------ | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `Room`       | 接続ごとの attachment (端末の実寸と置き方、ボールを持っているか)              | `ping` / `pong` の時刻同期、配置の共有、端末間のボールの受け渡し             |
| `PuzzleRoom` | KV API に `game` / `roster` / `adminSecret` / `image` / `imageMeta` / `trace` | 管理者とタイルの役割、パズル画像の保存 (1.5 MB まで)、alarm による軌跡の判定 |

映像は配っていない。各タイルは状態と時刻だけを受け取り、自分の範囲を自分で描く。パズル画像も各タイルが丸ごと取得し、自分の範囲を canvas で切り出して描く。

## 環境

| 環境       | Worker                                 | URL                                         | 更新のきっかけ                                       |
| ---------- | -------------------------------------- | ------------------------------------------- | ---------------------------------------------------- |
| 本番       | `karaokebu`                            | https://karaokebu.karaokebu.workers.dev     | `v*` タグの push (GitHub Release でも可)             |
| 開発       | `karaokebu-dev`                        | https://karaokebu-dev.karaokebu.workers.dev | `main` への push (apps・packages・lockfile の変更時) |
| プレビュー | `karaokebu-dev` の preview `pr-<番号>` | PR にコメントされる URL                     | PR の作成・更新。閉じると削除                        |
| ローカル   | —                                      | Vite + `@cloudflare/vite-plugin`            | 手元で起動                                           |

## CI とデプロイ

```mermaid
flowchart LR
  pr["Pull Request"] --> ci["CI<br/>lint・format・knip<br/>型チェック・テスト<br/>cf deploy --dry-run"]
  pr --> lock["Actions Lock<br/>gh actions-lock --verify"]
  pr --> preview["Preview<br/>cf previews deploy pr-N"]
  preview --> previewUrl["preview URL<br/>PR にコメント"]

  main["main への push"] --> dev["Deploy (dev)<br/>cf build → cf deploy --prebuilt"]
  dev --> devWorker["karaokebu-dev"]

  tag["タグ v*"] --> prod["Deploy (prod)<br/>KARAOKEBU_ENV=production"]
  prod --> prodWorker["karaokebu"]
```

- すべて GitHub Actions。Node と pnpm は共通の `.github/actions/setup` で入れる
- Cloudflare の API トークンとアカウント ID はリポジトリシークレット (`CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID`) に置く
- フォークからの PR にはシークレットが渡らないので、プレビューは作られない

## これから足すもの: 映像配信

[ADR 0001](adr/0001-multi-tile-video-distribution.md) で採用済み、未実装。AWS の GPU ワークステーションのブラウザで映像を作って端末ごとに切り出し、Cloudflare MoQ relay で各タイル端末に届ける。制御は今の Worker と Room DO を広げて担う。

```mermaid
flowchart LR
  pc["配信 PC (AWS GPU)<br/>映像を作る → 端末ごとに crop<br/>→ VideoEncoder (H.264)"]
  relay["Cloudflare MoQ relay"]
  tiles["タイル端末<br/>自分の track だけを subscribe"]
  cf["Worker + Room DO<br/>切り出し計画・時刻同期・トークン"]

  pc -- "publish tile/&lt;deviceId&gt;<br/>(WebTransport)" --> relay
  relay -- "subscribe" --> tiles
  cf <-. "WebSocket" .-> pc
  cf <-. "WebSocket" .-> tiles
```
