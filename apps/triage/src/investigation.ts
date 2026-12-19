import { type Alert, kickoffPrompt } from "#/alert.ts";
import managedAgents from "#/managed-agents.json" with { type: "json" };

import type Anthropic from "@anthropic-ai/sdk";

const BUDGET_CENTS = "300";

export const startInvestigation = async (client: Anthropic, alert: Alert, threadId: string) => {
  const session = await client.beta.sessions.create({
    agent: managedAgents.agentId,
    budget: { max_list_cost: { amount: BUDGET_CENTS, currency: "USD" }, type: "limit" },
    environment_id: managedAgents.environmentId,
    initial_events: [
      { content: [{ text: kickoffPrompt(alert), type: "text" }], type: "user.message" },
    ],
    metadata: { discord_thread_id: threadId, issue_id: alert.issueId },
    title: alert.title.slice(0, 200),
    vault_ids: [managedAgents.vaultId],
  });
  return session.id;
};

export const askFollowUp = async (
  client: Anthropic,
  sessionId: string,
  { asker, question }: { asker: string; question: string },
) => {
  await client.beta.sessions.events.send(sessionId, {
    events: [
      {
        content: [{ text: `${asker} さんからの質問:\n${question}`, type: "text" }],
        type: "user.message",
      },
    ],
  });
};

export const readProgress = async (client: Anthropic, sessionId: string) => {
  const messages: { id: string; text: string }[] = [];
  let stop: { eventIds: string[]; type: string } | null = null;
  for await (const event of client.beta.sessions.events.list(sessionId)) {
    if (event.type === "agent.message") {
      const text = event.content.flatMap((block) => (block.type === "text" ? [block.text] : []));
      messages.push({ id: event.id, text: text.join("\n") });
    } else if (event.type === "session.status_idle") {
      stop = {
        eventIds: event.stop_reason.type === "requires_action" ? event.stop_reason.event_ids : [],
        type: event.stop_reason.type,
      };
    } else if (event.type === "session.status_running") {
      stop = null;
    }
  }
  return { messages, stop };
};

export const denyPendingTools = async (
  client: Anthropic,
  sessionId: string,
  eventIds: string[],
) => {
  await client.beta.sessions.events.send(sessionId, {
    events: eventIds.map((id) => ({
      deny_message:
        "無人で動いているので、確認が必要な操作は実行できません。別の方法で調べてください。",
      result: "deny" as const,
      tool_use_id: id,
      type: "user.tool_confirmation" as const,
    })),
  });
};
