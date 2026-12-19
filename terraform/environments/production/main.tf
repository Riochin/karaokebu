module "deploy_token" {
  source = "../../modules/deploy-token"

  cloudflare_account_id = var.cloudflare_account_id
  environment           = "production"
}
