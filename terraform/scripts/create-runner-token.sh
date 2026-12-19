#!/usr/bin/env bash
set -euo pipefail

: "${CLOUDFLARE_ACCOUNT_ID:?CLOUDFLARE_ACCOUNT_ID を karaokebu のアカウント ID にしてから実行する}"

name=karaokebu-terraform
root=$(cd "$(dirname "$0")/../.." && pwd)
env_file="$root/terraform/.env"
cf() { pnpm --dir "$root" --filter worker exec cf "$@"; }

if [[ ! -e "$env_file" ]]; then
  echo "$env_file がない。先に bootstrap-state.sh を実行する" >&2
  exit 1
fi
if grep -q '^CLOUDFLARE_API_TOKEN=' "$env_file"; then
  echo "$env_file にトークンがすでにある。作り直すときはその行を消してから実行する" >&2
  exit 1
fi

group_ids=$(for group in "Account API Tokens Read" "Account API Tokens Write"; do
  cf accounts tokens permission-groups list --name "$group" | jq -er '.[0].id'
done | jq -Rsc 'split("\n") | map(select(length > 0) | {id: .})')
policies=$(jq -nc \
  --argjson groups "$group_ids" \
  --arg account "com.cloudflare.api.account.${CLOUDFLARE_ACCOUNT_ID}" \
  '[{effect: "allow", permission_groups: $groups, resources: {($account): "*"}}]')
token=$(cf accounts tokens create --name "$name" --policies "$policies")

umask 077
echo "CLOUDFLARE_API_TOKEN=$(jq -er '.value' <<<"$token")" >>"$env_file"

echo "Terraform を動かすトークン $name を作り、$env_file に書いた" >&2
