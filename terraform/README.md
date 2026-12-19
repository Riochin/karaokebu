# terraform

Workers 以外の Cloudflare のリソースを定義する。Worker そのもの (スクリプト、Durable Object、プレビュー) は `apps/worker/cloudflare.config.ts` と `cf deploy` / `cf previews` が持つ。GitHub の設定 (environment や secret) は Terraform では扱わない。

```
terraform/
├── environments/          環境ごとのルート。state も環境ごとに分ける
│   ├── dev/
│   ├── preview/
│   └── production/
├── modules/
│   └── deploy-token/      デプロイ先 1 つ分の Cloudflare のトークン
└── scripts/
    └── bootstrap-state.sh  state を置く R2 バケットを cf CLI で作る (最初の 1 回だけ)
```

| 環境         | 使うワークフロー  | デプロイ先                               |
| ------------ | ----------------- | ---------------------------------------- |
| `dev`        | `deploy-dev.yml`  | `karaokebu-dev`                          |
| `preview`    | `preview.yml`     | `karaokebu-dev` のプレビュー `pr-<番号>` |
| `production` | `deploy-prod.yml` | `karaokebu`                              |

各環境で、`deploy-token` が Cloudflare のアカウントトークン `karaokebu-<環境>-deploy` (Workers Scripts Write / Account Settings Read) を作る。

## 最初の 1 回

state は R2 のバケット `karaokebu-tfstate` に、S3 互換の backend で置く。バケットは Terraform では管理せず、cf CLI で作る。

```sh
pnpm --filter worker exec cf auth login   # karaokebu のアカウントで
CLOUDFLARE_ACCOUNT_ID=<アカウント ID> terraform/scripts/bootstrap-state.sh
```

スクリプトはバケットと、そのバケットだけを読み書きできるトークンを作り、backend の接続情報を `terraform/.env` (git の管理外) に書く。

## 普段の使い方

```sh
set -a && source terraform/.env && set +a
export CLOUDFLARE_API_TOKEN=<アカウントトークンを作れるトークン>

cd terraform/environments/dev
terraform init
terraform plan
terraform apply
```

`CLOUDFLARE_API_TOKEN` には、Account API Tokens Write を持つトークンを使う。

## トークンを GitHub に登録する

トークンを新しく作ったとき (最初の `apply` や作り直したとき) は、その値を GitHub の environment の secret に手で登録する。

```sh
set -a && source terraform/.env && set +a
for env in dev preview production; do
  terraform -chdir=terraform/environments/$env init -input=false
  terraform -chdir=terraform/environments/$env output -raw cloudflare_api_token \
    | gh secret set CLOUDFLARE_API_TOKEN --env $env
done
```

## GitHub Actions

`.github/workflows/terraform.yml` が、PR では `fmt` と `validate` だけを、`main` への push と手動実行では 3 環境を順に `apply` する。

`apply` のジョブは GitHub の environment `terraform` の secret を読む。

| secret                  | 中身                                                            |
| ----------------------- | --------------------------------------------------------------- |
| `CLOUDFLARE_API_TOKEN`  | Account API Tokens Read / Write を持つ Cloudflare のトークン    |
| `AWS_ACCESS_KEY_ID`     | `bootstrap-state.sh` が作る `karaokebu-tfstate` のトークンの ID |
| `AWS_SECRET_ACCESS_KEY` | 同じトークンの値の SHA-256                                      |
| `CLOUDFLARE_ACCOUNT_ID` | karaokebu のアカウント ID                                       |

environment `terraform` には、デプロイできるブランチを `main` だけに絞る設定を入れる。
