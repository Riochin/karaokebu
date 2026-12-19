output "id" {
  value = cloudflare_account_token.deploy.id
}

output "value" {
  value     = cloudflare_account_token.deploy.value
  sensitive = true
}
