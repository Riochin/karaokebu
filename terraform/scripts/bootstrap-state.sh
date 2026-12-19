#!/usr/bin/env bash
set -euo pipefail

: "${CLOUDFLARE_ACCOUNT_ID:?CLOUDFLARE_ACCOUNT_ID を karaokebu のアカウント ID にしてから実行する}"

bucket=karaokebu-tfstate
root=$(cd "$(dirname "$0")/../.." && pwd)
env_file="$root/terraform/.env"
cf() { pnpm --dir "$root" --filter worker exec cf "$@"; }

if [[ -e "$env_file" ]]; then
  echo "$env_file がすでにある。作り直すときは消してから実行する" >&2
  exit 1
fi

cf r2 buckets create --name "$bucket" --location-hint apac

group_id=$(cf accounts tokens permission-groups list --name "Workers R2 Storage Bucket Item Write" | jq -er '.[0].id')
policies=$(jq -nc \
  --arg group "$group_id" \
  --arg bucket "com.cloudflare.edge.r2.bucket.${CLOUDFLARE_ACCOUNT_ID}_default_${bucket}" \
  '[{effect: "allow", permission_groups: [{id: $group}], resources: {($bucket): "*"}}]')
token=$(cf accounts tokens create --name "$bucket" --policies "$policies")

umask 077
{
  echo "AWS_ACCESS_KEY_ID=$(jq -er '.id' <<<"$token")"
  echo "AWS_SECRET_ACCESS_KEY=$(jq -jer '.value' <<<"$token" | shasum -a 256 | cut -d ' ' -f 1)"
  echo "AWS_ENDPOINT_URL_S3=https://${CLOUDFLARE_ACCOUNT_ID}.r2.cloudflarestorage.com"
  echo "TF_VAR_cloudflare_account_id=${CLOUDFLARE_ACCOUNT_ID}"
} >"$env_file"

echo "R2 バケット $bucket と、それだけを読み書きできるトークンを作り、$env_file に書いた" >&2
