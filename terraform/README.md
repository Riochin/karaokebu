# terraform

Workers 以外のインフラを定義する。Worker そのもの (スクリプト、Durable Object、プレビュー) は `apps/worker/cloudflare.config.ts` と `cf deploy` / `cf previews` が持つ。

```
terraform/
├── environments/          環境ごとのルート。state も環境ごとに分ける
│   ├── dev/
│   ├── preview/
│   └── production/
├── modules/
│   └── deploy-environment/  デプロイ先 1 つ分 (Cloudflare のトークン + GitHub の environment と secret)
└── scripts/
    └── bootstrap-state.sh  state を置く R2 バケットを cf CLI で作る (最初の 1 回だけ)
```

| 環境         | 使うワークフロー  | デプロイ先                               |
| ------------ | ----------------- | ---------------------------------------- |
| `dev`        | `deploy-dev.yml`  | `karaokebu-dev`                          |
| `preview`    | `preview.yml`     | `karaokebu-dev` のプレビュー `pr-<番号>` |
| `production` | `deploy-prod.yml` | `karaokebu`                              |

各環境で、`deploy-environment` が次のものを作る。

- Cloudflare のアカウントトークン `karaokebu-<環境>-deploy` (Workers Scripts Write / Account Settings Read)
- GitHub の environment と、その secret `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID`

## 最初の 1 回

state は R2 のバケット `karaokebu-tfstate` に、S3 互換の backend で置く。バケットは Terraform では管理せず、cf CLI で作る。

```sh
pnpm --filter worker exec cf auth login   # karaokebu のアカウントで
CLOUDFLARE_ACCOUNT_ID=<アカウント ID> terraform/scripts/bootstrap-state.sh
```

スクリプトはバケットと、そのバケットだけを読み書きできるトークンを作り、backend の接続情報を `terraform/.env` (git の管理外) に書く。

GitHub の environment (`dev` / `preview` / `production`) はすでにあるので、`import` ブロックで取り込む。

## 普段の使い方

```sh
set -a && source terraform/.env && set +a
export CLOUDFLARE_API_TOKEN=<アカウントトークンを作れるトークン>
export GITHUB_TOKEN=$(gh auth token)

cd terraform/environments/dev
terraform init
terraform plan
terraform apply
```

`CLOUDFLARE_API_TOKEN` には、Account API Tokens Write を持つトークンを使う。`GITHUB_TOKEN` には、リポジトリの environment と secret を書き換えられる権限が要る。

## GitHub Actions

`.github/workflows/terraform.yml` が、PR では `fmt` と `validate` だけを、`main` への push と手動実行では 3 環境を順に `apply` する。

`apply` のジョブは GitHub の environment `terraform` の secret を読む。この environment と secret は Terraform の外で作る。

| secret                  | 中身                                                                                                                         |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `CLOUDFLARE_API_TOKEN`  | Cloudflare のトークン `githubactions-terraform` (Account API Tokens Read / Edit と、`karaokebu-tfstate` の Bucket Item Edit) |
| `AWS_ACCESS_KEY_ID`     | 上のトークンの ID                                                                                                            |
| `AWS_SECRET_ACCESS_KEY` | 上のトークンの値の SHA-256                                                                                                   |
| `CLOUDFLARE_ACCOUNT_ID` | karaokebu のアカウント ID                                                                                                    |
| `TF_GITHUB_TOKEN`       | リポジトリの environment と secret を書き換えられる GitHub のトークン (リポジトリのオーナーのもの)                           |

environment `terraform` には、デプロイできるブランチを `main` だけに絞る設定を入れる。

## 移行するときに確認すること

- `apply` するとデプロイ用のトークンが新しく作られ、environment の secret が上書きされる。最初の `apply` のあとに、各ワークフローのデプロイが通ることを確かめる
- これまで使っていたリポジトリ secret `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` と、元のトークンは、移行を確かめたあとに手で消す
