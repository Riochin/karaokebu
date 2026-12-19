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
    ├── bootstrap-state.sh      state を置く R2 バケットを作る (最初の 1 回だけ)
    └── create-runner-token.sh  Terraform を動かすトークンを作る (最初の 1 回だけ)
```

| 環境         | 使うワークフロー  | デプロイ先                               |
| ------------ | ----------------- | ---------------------------------------- |
| `dev`        | `deploy-dev.yml`  | `karaokebu-dev`                          |
| `preview`    | `preview.yml`     | `karaokebu-dev` のプレビュー `pr-<番号>` |
| `production` | `deploy-prod.yml` | `karaokebu`                              |

各環境で、`deploy-token` が Cloudflare のアカウントトークン `karaokebu-<環境>-deploy` (Workers Scripts Write / Account Settings Read) を作る。

## 最初の 1 回

Terraform を動かすのに要るものは、Terraform では管理せず、cf CLI で手で作る。

- state を置く R2 のバケット `karaokebu-tfstate` (S3 互換の backend で使う) と、そのバケットだけを読み書きできるトークン
- Terraform がデプロイ用トークンを作るのに使うトークン `karaokebu-terraform` (Account API Tokens Read / Write だけを持つ)

```sh
pnpm --filter worker exec cf auth login   # karaokebu のアカウントで
export CLOUDFLARE_ACCOUNT_ID=<アカウント ID>
terraform/scripts/bootstrap-state.sh
terraform/scripts/create-runner-token.sh
```

どちらのスクリプトも、接続情報を `terraform/.env` (git の管理外) に書く。

GitHub Actions から `apply` するために、`.env` の値を environment `terraform` の secret に登録する。

```sh
set -a && source terraform/.env && set +a
printf %s "$CLOUDFLARE_API_TOKEN" | gh secret set CLOUDFLARE_API_TOKEN --env terraform
printf %s "$AWS_ACCESS_KEY_ID" | gh secret set AWS_ACCESS_KEY_ID --env terraform
printf %s "$AWS_SECRET_ACCESS_KEY" | gh secret set AWS_SECRET_ACCESS_KEY --env terraform
printf %s "$TF_VAR_cloudflare_account_id" | gh secret set CLOUDFLARE_ACCOUNT_ID --env terraform
```

environment `terraform` には、デプロイできるブランチを `main` だけに絞る設定を入れる (リポジトリの管理者が Settings → Environments で行う)。

## 普段の使い方

```sh
set -a && source terraform/.env && set +a

cd terraform/environments/dev
terraform init
terraform plan
terraform apply
```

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

`.github/workflows/terraform.yml` が、PR では `fmt` と `validate` だけを、`main` への push と手動実行では 3 環境を順に `apply` する。`apply` のジョブは、「最初の 1 回」で登録した environment `terraform` の secret を読む。
