variable "cloudflare_account_id" {
  type = string
}

variable "environment" {
  type        = string
  description = "デプロイ先の環境名。トークンの名前に使う"
}
