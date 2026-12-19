import Anthropic from "@anthropic-ai/sdk";
import { Hono } from "hono";

import { alertMessage, alertSchema } from "#/alert.ts";
import { discordClient, interactionSchema, verifyInteraction } from "#/discord.ts";
import {
  askFollowUp,
  denyPendingTools,
  readProgress,
  startInvestigation,
} from "#/investigation.ts";

import type { DirectoryClient } from "#/directory.ts";

type Bindings = Env & { directory: DirectoryClient };

const INTERACTION = { command: 2, ping: 1 } as const;
const RESPONSE = { deferred: 5, message: 4, pong: 1 } as const;
const EPHEMERAL = 64;

const STOP_NOTICE: Record<string, string> = {
  budget_reached:
    "この調査は費用の上限に達したので止まりました。続きが必要なら上限を上げてください。",
  refusal: "モデルがこの依頼への回答を控えたため、調査を続けられませんでした。",
  retries_exhausted: "エラーが続いたため、調査を中断しました。もう一度 /ask で聞いてください。",
};

const sameSecret = async (given: string, expected: string) => {
  const encoder = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(given)),
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
  ]);
  return crypto.subtle.timingSafeEqual(a, b);
};

const unwrapWebhook = (
  client: Anthropic,
  body: string,
  options: { headers: Record<string, string>; key: string },
) => {
  try {
    return client.beta.webhooks.unwrap(body, options);
  } catch {
    return null;
  }
};

export const app = new Hono<{ Bindings: Bindings }>()
  .post("/newrelic", async (c) => {
    const token = c.req.header("Authorization")?.replace(/^Bearer /u, "") ?? "";
    if (!(await sameSecret(token, c.env.ALERT_WEBHOOK_TOKEN))) {
      return c.body(null, 401);
    }
    const parsed = alertSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return c.body(null, 400);
    }
    const alert = parsed.data;
    const { directory } = c.env;
    const discord = discordClient(c.env.DISCORD_BOT_TOKEN);

    const existingThread = await directory.threadForIssue(alert.issueId);
    if (existingThread) {
      await discord.postMessage(existingThread, alertMessage(alert));
      return c.body(null, 204);
    }
    const messageId = await discord.postMessage(c.env.DISCORD_CHANNEL_ID, alertMessage(alert));
    if (alert.state === "CLOSED") {
      return c.body(null, 204);
    }
    const threadId = await discord.startThread(c.env.DISCORD_CHANNEL_ID, messageId, alert.title);
    await directory.linkIssue(alert.issueId, threadId);
    try {
      const client = new Anthropic({ apiKey: c.env.ANTHROPIC_API_KEY });
      const sessionId = await startInvestigation(client, alert, threadId);
      await directory.linkSession(threadId, sessionId);
      await discord.postText(
        threadId,
        "一次調査を始めました。結果はこのスレッドに投稿します。続きは `/ask` で聞けます。",
      );
    } catch (error) {
      console.error("Failed to start an investigation", error);
      await discord.postText(
        threadId,
        "調査を開始できませんでした。Worker のログを確認してください。",
      );
    }
    return c.body(null, 204);
  })
  .post("/anthropic/webhook", async (c) => {
    const client = new Anthropic({ apiKey: c.env.ANTHROPIC_API_KEY });
    const body = await c.req.text();
    const event = unwrapWebhook(client, body, {
      headers: Object.fromEntries(c.req.raw.headers),
      key: c.env.ANTHROPIC_WEBHOOK_SIGNING_KEY,
    });
    if (!event) {
      return c.body(null, 400);
    }
    if (
      event.data.type !== "session.status_idled" &&
      event.data.type !== "session.status_terminated"
    ) {
      return c.body(null, 204);
    }
    const sessionId = event.data.session_id;
    const { directory } = c.env;
    const threadId = await directory.threadForSession(sessionId);
    if (!threadId) {
      return c.body(null, 204);
    }
    const discord = discordClient(c.env.DISCORD_BOT_TOKEN);
    const { messages, stop } = await readProgress(client, sessionId);
    const unposted = await directory.claimUnposted(
      sessionId,
      messages.map(({ id }) => id),
    );
    for (const { id, text } of messages) {
      if (unposted.includes(id) && text.trim()) {
        // oxlint-disable-next-line no-await-in-loop -- 発言の順に投稿する
        await discord.postText(threadId, text);
      }
    }
    if (stop?.type === "requires_action") {
      await denyPendingTools(client, sessionId, stop.eventIds);
    }
    const notice = STOP_NOTICE[stop?.type ?? ""];
    const [noticeKey] = await directory.claimUnposted(sessionId, [
      `notice:${stop?.type ?? ""}:${event.id}`,
    ]);
    if (notice && noticeKey) {
      await discord.postText(threadId, notice);
    }
    return c.body(null, 204);
  })
  .post("/discord/interactions", async (c) => {
    const body = await c.req.text();
    const verified = await verifyInteraction({
      body,
      publicKey: c.env.DISCORD_PUBLIC_KEY,
      signature: c.req.header("X-Signature-Ed25519") ?? "",
      timestamp: c.req.header("X-Signature-Timestamp") ?? "",
    });
    if (!verified) {
      return c.body(null, 401);
    }
    const interaction = interactionSchema.parse(JSON.parse(body));
    if (interaction.type === INTERACTION.ping) {
      return c.json({ type: RESPONSE.pong });
    }
    const reply = (content: string) =>
      c.json({ data: { content, flags: EPHEMERAL }, type: RESPONSE.message });
    if (interaction.type !== INTERACTION.command || interaction.data?.name !== "ask") {
      return reply("対応していない操作です。");
    }
    if (interaction.guild_id !== c.env.DISCORD_GUILD_ID) {
      return reply("このサーバーでは使えません。");
    }
    const question = interaction.data.options?.find(({ name }) => name === "question")?.value;
    if (typeof question !== "string" || !question.trim() || question.length > 2000) {
      return reply("質問を 2000 文字以内で入力してください。");
    }
    const { directory } = c.env;
    const sessionId = await directory.sessionForThread(interaction.channel_id ?? "");
    if (!sessionId) {
      return reply("このスレッドには調査がありません。アラートのスレッドの中で使ってください。");
    }
    const asker =
      interaction.member?.user.global_name ?? interaction.member?.user.username ?? "誰か";
    const discord = discordClient(c.env.DISCORD_BOT_TOKEN);
    const client = new Anthropic({ apiKey: c.env.ANTHROPIC_API_KEY });
    c.executionCtx.waitUntil(
      askFollowUp(client, sessionId, { asker, question })
        .then(
          () =>
            `> ${question.replaceAll("\n", "\n> ")}\n調べています。結果はこのスレッドに投稿します。`,
        )
        .catch((error: unknown) => {
          console.error("Failed to send a follow-up question", error);
          return "質問を送れませんでした。調査が終了しているか、費用の上限に達している可能性があります。";
        })
        .then(async (content) => {
          await discord.editInteractionReply(
            c.env.DISCORD_APPLICATION_ID,
            interaction.token,
            content,
          );
        }),
    );
    return c.json({ type: RESPONSE.deferred });
  });
