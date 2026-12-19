data "cloudflare_account_api_token_permission_groups_list" "deploy" {
  for_each = toset(["Workers Scripts Write", "Account Settings Read"])

  account_id = var.cloudflare_account_id
  name       = each.key
}

resource "cloudflare_account_token" "deploy" {
  account_id = var.cloudflare_account_id
  name       = "karaokebu-${var.environment}-deploy"

  policies = [{
    effect            = "allow"
    permission_groups = [for group in data.cloudflare_account_api_token_permission_groups_list.deploy : { id = one(group.result).id }]
    resources         = jsonencode({ "com.cloudflare.api.account.${var.cloudflare_account_id}" = "*" })
  }]
}
