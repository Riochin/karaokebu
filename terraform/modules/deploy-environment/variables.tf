variable "cloudflare_account_id" {
  type = string
}

variable "github_repository" {
  type = string
}

variable "environment" {
  type        = string
  description = "GitHub の environment 名。デプロイ用トークンの名前にも使う"
}
