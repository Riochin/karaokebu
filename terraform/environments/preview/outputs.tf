output "cloudflare_api_token_id" {
  value = module.deploy_token.id
}

output "cloudflare_api_token" {
  value     = module.deploy_token.value
  sensitive = true
}
