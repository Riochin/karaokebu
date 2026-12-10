---
name: dev-workflow
description: karaokebu モノレポ (pnpm workspace / Hono on Cloudflare Workers / React Server Components on Vite) の開発コマンド、ローカル起動、検証、ブランチ・PR・マージの手順。セットアップ、ローカルでの動作確認、lint・型チェック・ビルド、パッケージ追加、コミットや PR 作成のときに使う。
---

# 開発ワークフロー

## 構成

| パス         | 内容                                                                                                                                |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| `backend/`   | Hono on Cloudflare Workers。`cf` CLI + Vite (`@cloudflare/vite-plugin`)。wrangler は使わない                                        |
| `frontend/`  | React Server Components。Vite + `@vitejs/plugin-rsc`。エントリは `src/framework/entry.{rsc,ssr,browser}.tsx`、画面は `src/root.tsx` |
| `packages/*` | 共有パッケージ置き場 (例: `packages/shared/`)。追加したら `"name"` を付けて `workspace:*` で参照                                    |

ESLint (flat config, typescript-eslint, react-hooks) と Prettier はルートで一括管理。各パッケージに個別の設定は置かない。

## コマンド (ルートで実行)

```sh
pnpm install
pnpm lint            # / pnpm lint:fix
pnpm format          # / pnpm format:check
pnpm --filter backend typecheck    # .cloudflare/types も再生成
pnpm --filter backend build
pnpm --filter frontend typecheck
pnpm --filter frontend build
```

パッケージ追加は対象を明示する: `pnpm --filter backend add zod`、ルートの開発ツールは `pnpm add -Dw <pkg>`。
zsh では `workspace:*` をクォートする (`pnpm add 'backend@workspace:*'`)。

## ローカル起動

```sh
pnpm --filter backend dev    # http://localhost:8787
pnpm --filter frontend dev   # http://localhost:5173
```

- ポートは各 `vite.config.ts` で `strictPort` 固定。どちらも Vite で動くため、固定しないと衝突してずれる
- frontend は backend を `VITE_API_URL` (既定 `http://localhost:8787`) に取りに行くので、画面確認時は両方起動する
- dev サーバーを立てずに backend のルートだけ確かめるなら `cd backend && npx hono request <path>`

## 変更後の検証

コミット前に以下がすべて通ることを確認する。

1. `pnpm lint`
2. `pnpm format:check`
3. `pnpm --filter backend typecheck && pnpm --filter frontend typecheck`
4. 影響するパッケージの `build`
5. API を変えたら `hono request`、画面を変えたら両方起動して `curl http://localhost:5173` 等で表示を確認

## ブランチ・PR・マージ

- `main` に直接コミットしない。`feat/...` / `chore/...` / `fix/...` ブランチを切る
- コミットメッセージは Conventional Commits (`feat(backend): ...`) で英語
- PR は `gh pr create --base main`。本文に Summary と Verification を書く
- リポジトリはマージコミット禁止。マージは `gh pr merge <番号> --squash --delete-branch`
- マージ後はローカルを `main` に戻して `git pull`
