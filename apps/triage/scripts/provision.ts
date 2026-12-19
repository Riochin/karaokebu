import Anthropic from "@anthropic-ai/sdk";
import { readFile, writeFile } from "node:fs/promises";
import process from "node:process";
import { fileURLToPath } from "node:url";

import managedAgents from "#/managed-agents.json" with { type: "json" };

const NAME = "karaokebu-alert-triage";
const NEW_RELIC_HOST = "api.newrelic.com";

const required = (name: string) => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set`);
  }
  return value;
};

const client = new Anthropic();
const accountId = required("NEW_RELIC_ACCOUNT_ID");
const template = await readFile(
  fileURLToPath(new URL("../agent/system-prompt.md", import.meta.url).href),
  "utf8",
);

const agentConfig = {
  description: "New Relic のアラートを一次調査して Discord のスレッドに報告する",
  model: "claude-opus-5-5",
  name: NAME,
  system: template.replaceAll("{{NEW_RELIC_ACCOUNT_ID}}", accountId),
  tools: [
    {
      configs: [
        { enabled: false, name: "web_fetch" as const },
        { enabled: false, name: "web_search" as const },
      ],
      default_config: { enabled: true, permission_policy: { type: "auto" as const } },
      type: "agent_toolset_20260401" as const,
    },
  ],
};

let { agentId, environmentId, vaultId } = managedAgents;

if (agentId) {
  const current = await client.beta.agents.retrieve(agentId);
  await client.beta.agents.update(agentId, { ...agentConfig, version: current.version });
} else {
  const agent = await client.beta.agents.create(agentConfig);
  agentId = agent.id;
}

if (!environmentId) {
  const environment = await client.beta.environments.create({
    config: {
      networking: { allowed_hosts: [NEW_RELIC_HOST, "github.com"], type: "limited" },
      type: "cloud",
    },
    name: NAME,
  });
  environmentId = environment.id;
}

if (!vaultId) {
  const vault = await client.beta.vaults.create({ display_name: NAME });
  await client.beta.vaults.credentials.create(vault.id, {
    auth: {
      injection_location: { header: true },
      networking: { allowed_hosts: [NEW_RELIC_HOST], type: "limited" },
      secret_name: "NEW_RELIC_API_KEY",
      secret_value: required("NEW_RELIC_API_KEY"),
      type: "environment_variable",
    },
    display_name: "New Relic (調査用)",
  });
  vaultId = vault.id;
}

await writeFile(
  fileURLToPath(new URL("../src/managed-agents.json", import.meta.url).href),
  `${JSON.stringify({ agentId, environmentId, vaultId }, null, 2)}\n`,
);
process.stdout.write(`agent ${agentId}\nenvironment ${environmentId}\nvault ${vaultId}\n`);
