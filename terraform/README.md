# terraform

Worker が使う、Worker 以外の Cloudflare のリソースを定義する。Worker そのもの (スクリプト、Durable Object、プレビュー、secret) は `apps/worker/cloudflare.config.ts` と `cf deploy` / `cf previews` が持つ。

```
terraform/
├── environments/          環境ごとのルート。state も環境ごとに分ける
│   ├── dev/
│   └── production/
└── scripts/
    └── bootstrap-state.sh  state を置く R2 バケットを cf CLI で作る (最初の 1 回だけ)
```

| 環境         | 作るもの                         | 使う Worker                                    |
| ------------ | -------------------------------- | ---------------------------------------------- |
| `dev`        | MoQ relay `karaokebu-dev`        | `karaokebu-dev` と、そのプレビュー `pr-<番号>` |
| `production` | MoQ relay `karaokebu-production` | `karaokebu`                                    |

## 最初の 1 回

state は R2 のバケット `karaokebu-tfstate` に、S3 互換の backend で置く。バケットは Terraform では管理せず、cf CLI で作る。

```sh
pnpm --filter worker exec cf auth login   # karaokebu のアカウントで
CLOUDFLARE_ACCOUNT_ID=<アカウント ID> terraform/scripts/bootstrap-state.sh
```

`terraform/.env` (git の管理外) には、リポジトリの secret と同じ値を書く。

```sh
AWS_ACCESS_KEY_ID=<R2 のトークンの ID>
AWS_SECRET_ACCESS_KEY=<R2 のトークンの値の SHA-256>
AWS_ENDPOINT_URL_S3=https://<アカウント ID>.r2.cloudflarestorage.com
TF_VAR_cloudflare_account_id=<アカウント ID>
CLOUDFLARE_API_TOKEN=<Terraform を動かすトークン>
```

## 普段の使い方

```sh
set -a && source terraform/.env && set +a

cd terraform/environments/dev
terraform init
terraform plan
terraform apply
```

## relay のトークンを Worker に登録する

relay を新しく作ったときは、そのトークンを Worker の secret に手で登録する。publish 用には publish と subscribe の両方ができるトークンを、subscribe 用には subscribe だけのトークンを使う。

```sh
set -a && source terraform/.env && set +a
register() {
  terraform -chdir=terraform/environments/$1 init -input=false >/dev/null
  terraform -chdir=terraform/environments/$1 output -raw moq_relay_token_publish_subscribe \
    | npx wrangler secret put MOQ_RELAY_PUBLISH_TOKEN --name $2
  terraform -chdir=terraform/environments/$1 output -raw moq_relay_token_subscribe \
    | npx wrangler secret put MOQ_RELAY_SUBSCRIBE_TOKEN --name $2
}
register dev karaokebu-dev
register production karaokebu
```

## GitHub Actions

`.github/workflows/terraform.yml` が、PR では `fmt` と `validate` だけを、`main` への push と手動実行では dev と production を順に `apply` する。secret はデプロイのワークフローと同じリポジトリの secret (`CLOUDFLARE_API_TOKEN` / `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` / `CLOUDFLARE_ACCOUNT_ID`) を読む。
