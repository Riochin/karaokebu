#!/usr/bin/env bash
set -euo pipefail

: "${CLOUDFLARE_API_TOKEN:?}"
: "${TF_VAR_cloudflare_account_id:?}"
relay=${1:?relay の ID を渡す}
worker=${2:?Worker の名前を渡す}

api="https://api.cloudflare.com/client/v4/accounts/$TF_VAR_cloudflare_account_id"
label="worker:$worker"

call() {
  curl -fsS -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" -H "Content-Type: application/json" "$@"
}

issue_token() {
  call -X POST "$api/moq/relays/$relay/tokens" \
    --data "$(jq -nc --arg label "$label" --argjson operations "$1" '{label: $label, operations: $operations}')" \
    | jq -er '.result.issuers[0].cloudflare_tokens[0] | "\(.jti) \(.secret)"'
}

put_secret() {
  jq -nc --arg name "$1" --arg text "$2" '{name: $name, text: $text, type: "secret_text"}' \
    | call -X PUT "$api/workers/scripts/$worker/secrets" --data @- >/dev/null
}

publish=$(issue_token '["publish","subscribe"]')
subscribe=$(issue_token '["subscribe"]')
read -r publish_jti publish_secret <<<"$publish"
read -r subscribe_jti subscribe_secret <<<"$subscribe"
if [[ -n "${GITHUB_ACTIONS:-}" ]]; then
  echo "::add-mask::$publish_secret"
  echo "::add-mask::$subscribe_secret"
fi

put_secret MOQ_RELAY_ID "$relay"
put_secret MOQ_RELAY_PUBLISH_TOKEN "$publish_secret"
put_secret MOQ_RELAY_SUBSCRIBE_TOKEN "$subscribe_secret"

call "$api/moq/relays/$relay/tokens" \
  | jq -r --arg label "$label" --arg keep1 "$publish_jti" --arg keep2 "$subscribe_jti" \
    '.result.issuers[].cloudflare_tokens[] | select(.label == $label and .jti != $keep1 and .jti != $keep2) | .jti' \
  | while read -r jti; do
    call -X DELETE "$api/moq/relays/$relay/tokens/$jti" >/dev/null
  done

echo "relay $relay のトークンを発行し、Worker $worker の secret に入れた" >&2
