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

resource "github_repository_environment" "this" {
  repository  = var.github_repository
  environment = var.environment
}

resource "github_actions_environment_secret" "cloudflare_api_token" {
  repository  = var.github_repository
  environment = github_repository_environment.this.environment
  secret_name = "CLOUDFLARE_API_TOKEN"
  value       = cloudflare_account_token.deploy.value
}

resource "github_actions_environment_secret" "cloudflare_account_id" {
  repository  = var.github_repository
  environment = github_repository_environment.this.environment
  secret_name = "CLOUDFLARE_ACCOUNT_ID"
  value       = var.cloudflare_account_id
}
