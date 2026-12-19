variable "cloudflare_account_id" {
  type        = string
  description = "karaokebu のアカウント ID"
}

variable "discord_webhook_url" {
  type        = string
  description = "本番のアラートを流す Discord の Webhook の URL。空なら通知しない"
  default     = ""
  sensitive   = true
}
