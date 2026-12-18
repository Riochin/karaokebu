import { DurableObject } from "cloudflare:workers";
import { z } from "zod";

const RELAY_ENDPOINT = "https://draft-18.cloudflare.mediaoverquic.com/";

const relaySchema = z.object({
  publishToken: z.string().min(1),
  relayId: z.string().min(1),
  subscribeToken: z.string().min(1),
});

type Relay = z.infer<typeof relaySchema>;

const tokenSchema = z.object({ operations: z.array(z.string()), secret: z.string().min(1) });

const issuerSchema = z.object({
  cloudflare_tokens: z.array(tokenSchema).optional(),
  type: z.string(),
});

const createdRelaySchema = z.object({
  result: z.object({ issuers: z.array(issuerSchema), uid: z.string().min(1) }),
});

const connectionUrl = (token: string) => new URL(encodeURIComponent(token), RELAY_ENDPOINT).href;

export class StreamRelay extends DurableObject<Env> {
  private creating: Promise<Relay> | null = null;

  public async publishUrl(streamId: string) {
    const stored = this.stored();
    if (stored) {
      return connectionUrl(stored.publishToken);
    }
    this.creating ??= this.createRelay(streamId).finally(() => {
      this.creating = null;
    });
    const created = await this.creating;
    return connectionUrl(created.publishToken);
  }

  public subscribeUrl() {
    const stored = this.stored();
    return stored ? connectionUrl(stored.subscribeToken) : null;
  }

  private stored() {
    return relaySchema.safeParse(this.ctx.storage.kv.get("relay")).data;
  }

  private async createRelay(streamId: string): Promise<Relay> {
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(this.env.CLOUDFLARE_ACCOUNT_ID)}/moq/relays`,
      {
        body: JSON.stringify({ name: `karaokebu-${streamId}` }),
        headers: {
          Authorization: `Bearer ${this.env.CLOUDFLARE_MOQ_API_TOKEN}`,
          "Content-Type": "application/json",
        },
        method: "POST",
      },
    );
    if (!res.ok) {
      throw new Error(`Cloudflare API responded ${res.status} when creating a MoQ relay`);
    }
    const { result } = createdRelaySchema.parse(await res.json());
    const tokens = result.issuers
      .filter((issuer) => issuer.type === "cloudflare_jwt")
      .flatMap((issuer) => issuer.cloudflare_tokens ?? []);
    const publish = tokens.find((token) => token.operations.includes("publish"));
    const subscribe = tokens.find(
      (token) => token.operations.length === 1 && token.operations[0] === "subscribe",
    );
    if (!publish || !subscribe) {
      throw new Error("The created MoQ relay has no publish or subscribe token");
    }
    const relay = {
      publishToken: publish.secret,
      relayId: result.uid,
      subscribeToken: subscribe.secret,
    };
    this.ctx.storage.kv.put("relay", relay);
    return relay;
  }
}
