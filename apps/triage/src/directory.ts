import { DurableObject } from "cloudflare:workers";
import { z } from "zod";

const POSTED_LIMIT = 500;
const postedSchema = z.array(z.string());
const idSchema = z.string();

export class Directory extends DurableObject {
  public linkIssue(issueId: string, threadId: string) {
    this.ctx.storage.kv.put(`issue:${issueId}`, threadId);
  }

  public linkSession(threadId: string, sessionId: string) {
    this.ctx.storage.kv.put(`thread:${threadId}`, sessionId);
    this.ctx.storage.kv.put(`session:${sessionId}`, threadId);
  }

  public threadForIssue(issueId: string) {
    return idSchema.safeParse(this.ctx.storage.kv.get(`issue:${issueId}`)).data ?? null;
  }

  public sessionForThread(threadId: string) {
    return idSchema.safeParse(this.ctx.storage.kv.get(`thread:${threadId}`)).data ?? null;
  }

  public threadForSession(sessionId: string) {
    return idSchema.safeParse(this.ctx.storage.kv.get(`session:${sessionId}`)).data ?? null;
  }

  public claimUnposted(sessionId: string, eventIds: string[]) {
    const key = `posted:${sessionId}`;
    const posted = postedSchema.safeParse(this.ctx.storage.kv.get(key)).data ?? [];
    const unposted = eventIds.filter((id) => !posted.includes(id));
    this.ctx.storage.kv.put(key, [...posted, ...unposted].slice(-POSTED_LIMIT));
    return unposted;
  }
}

export type DirectoryClient = {
  claimUnposted: (sessionId: string, eventIds: string[]) => Promise<string[]>;
  linkIssue: (issueId: string, threadId: string) => Promise<void>;
  linkSession: (threadId: string, sessionId: string) => Promise<void>;
  sessionForThread: (threadId: string) => Promise<string | null>;
  threadForIssue: (issueId: string) => Promise<string | null>;
  threadForSession: (sessionId: string) => Promise<string | null>;
};
