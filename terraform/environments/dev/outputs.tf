output "moq_relay_id" {
  value = cloudflare_moq_relay.this.id
}

output "newrelic_dashboard_url" {
  value = module.newrelic.dashboard_url
}
