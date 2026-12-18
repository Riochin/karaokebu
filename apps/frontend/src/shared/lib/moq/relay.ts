import { z } from "zod";

export const DEFAULT_RELAY_URL = "https://draft-18.cloudflare.mediaoverquic.com";

export const relayFormSchema = z.object({
  relayToken: z.string().trim().max(2048),
  relayUrl: z.url({ protocol: /^https$/ }).max(2048),
});

export const relayEndpoint = ({ relayUrl, relayToken }: z.infer<typeof relayFormSchema>) => {
  const url = new URL(relayUrl);
  if (relayToken) {
    url.pathname = `${url.pathname.replace(/\/$/, "")}/${encodeURIComponent(relayToken)}`;
  }
  return url;
};
