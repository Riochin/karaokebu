output "environment" {
  value = github_repository_environment.this.environment
}

output "cloudflare_api_token_id" {
  value = cloudflare_account_token.deploy.id
}
