variable "worker_name" {
  type        = string
  description = "ログとトレースを送っている Worker の名前。New Relic では service.name になる"
}

variable "discord_webhook_url" {
  type        = string
  description = "アラートを流す Discord の Webhook の URL。空なら通知しない"
  default     = ""
  sensitive   = true
}
