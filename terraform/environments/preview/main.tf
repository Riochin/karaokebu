module "deploy_environment" {
  source = "../../modules/deploy-environment"

  cloudflare_account_id = var.cloudflare_account_id
  github_repository     = var.github_repository
  environment           = "preview"
}
