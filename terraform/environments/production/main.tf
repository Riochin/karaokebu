resource "cloudflare_moq_relay" "this" {
  account_id = var.cloudflare_account_id
  name       = "karaokebu-production"
}
