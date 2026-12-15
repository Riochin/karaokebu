import { z } from "zod";

const relaySettingsSchema = z.object({
  broadcast: z
    .string()
    .trim()
    .min(1)
    .max(128)
    .regex(/^[\w.-]+(?:\/[\w.-]+)*$/),
  endpoint: z
    .url({ protocol: /^https$/ })
    .max(512)
    .transform((value) => value.replace(/\/+$/, "")),
  token: z
    .string()
    .trim()
    .max(4096)
    .regex(/^[\w.~-]*$/),
});

export type RelaySettings = z.infer<typeof relaySettingsSchema>;

export type RelayRole = "publish" | "watch";

const defaultSettings: RelaySettings = {
  broadcast: "karaokebu/demo",
  endpoint: "https://draft-18.cloudflare.mediaoverquic.com",
  token: "",
};

const storageKey = (role: RelayRole) => `karaokebu:moq-relay:${role}`;

export const readRelaySettings = (role: RelayRole): RelaySettings => {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(storageKey(role)) ?? "null");
    return relaySettingsSchema.safeParse(raw).data ?? defaultSettings;
  } catch {
    return defaultSettings;
  }
};

export const saveRelaySettings = (role: RelayRole, settings: RelaySettings) => {
  localStorage.setItem(storageKey(role), JSON.stringify(settings));
};

export const parseRelaySettings = (form: FormData) =>
  relaySettingsSchema.safeParse({
    broadcast: form.get("broadcast"),
    endpoint: form.get("endpoint"),
    token: form.get("token"),
  });

export const relayUrl = ({ endpoint, token }: RelaySettings) =>
  new URL(token ? `${endpoint}/${token}` : endpoint);
