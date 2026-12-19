variable "cloudflare_account_id" {
  type        = string
  description = "karaokebu の Worker があるアカウントの ID"
}

variable "github_owner" {
  type    = string
  default = "Riochin"
}

variable "github_repository" {
  type    = string
  default = "karaokebu"
}
