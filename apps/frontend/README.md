# frontend

React Router (Framework モード, SSR) の画面。[Feature-Sliced Design](https://feature-sliced.design/) でディレクトリを分ける。単体ではビルド・デプロイせず、`apps/worker/` の Vite (`@react-router/dev/vite` + `@cloudflare/vite-plugin`) が `src/app/` をビルドして配信する。React Router の設定 (`react-router.config.ts`) と typegen の出力 (`.react-router/`) は `apps/worker/` 側にある。

## レイヤー

上から順に並べている。**下のレイヤーから上のレイヤーは import できない** (Oxlint の `no-restricted-imports` でエラー)。

| レイヤー        | 役割                                                                                                                     |
| --------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `src/app/`      | React Router の `appDirectory`。`root.tsx` / `routes.ts` / `entry.*.tsx` / グローバル CSS / ルートモジュール (`routes/`) |
| `src/pages/`    | 画面単位のスライス (`pages/home/` など)                                                                                  |
| `src/widgets/`  | 複数の feature / entity を組み合わせた大きめの UI ブロック                                                               |
| `src/features/` | ユーザー操作 (検索、予約など) 単位のスライス                                                                             |
| `src/entities/` | ドメインの実体 (曲、部員など) 単位のスライス                                                                             |
| `src/shared/`   | ドメインに依存しない共通部品 (`shared/api/`, `shared/ui/` など)                                                          |

`widgets` / `features` / `entities` は必要になったら作る。

- スライスは `ui/` / `api/` / `model/` / `lib/` などのセグメントに分け、スライス直下の `index.ts` を公開 API とする。スライスの外からは `#/pages/home/index.ts` のように `index.ts` 経由で import する
- ルートモジュール (`src/app/routes/*.tsx`) は loader / action / meta を持ち、表示は `pages` のコンポーネントに渡すだけにする (`./+types/*` の型はルートモジュールでしか使えないため)
- backend の API 呼び出しは loader / action で `context.get(apiContext)` (`#/shared/api/index.ts`)。クライアントは worker が `RouterContextProvider` に入れる

## コンポーネント

- **1 ファイル 1 コンポーネント** (Oxlint の `react/no-multi-comp`。React Router の API で複数 export が必要な `root.tsx` とルートモジュールのみ例外)
- コンポーネントごとにディレクトリを切り、`index.ts` から export する。**ディレクトリ名とファイル名は PascalCase** (`HomePage/HomePage.tsx`)。それ以外 (スライス・セグメント・ts ファイル) は kebab-case
- スタイルは **CSS Modules** (`*.module.css`) をコンポーネントと同じディレクトリに置く。全体に効かせるものだけ `src/app/styles/global.css`

```
src/pages/home/
├── index.ts                  # export { HomePage } from "#/pages/home/ui/HomePage/index.ts";
└── ui/
    └── HomePage/
        ├── index.ts
        ├── HomePage.tsx
        └── HomePage.module.css
```
