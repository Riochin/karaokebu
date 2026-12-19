output "moq_relay_id" {
  value = cloudflare_moq_relay.this.id
}

output "moq_relay_token_publish_subscribe" {
  value     = cloudflare_moq_relay.this.token_publish_subscribe
  sensitive = true
}

output "moq_relay_token_subscribe" {
  value     = cloudflare_moq_relay.this.token_subscribe
  sensitive = true
}
