import { z } from "zod";

export const CLOSE_CODE = { rejected: 4003, replaced: 4000 } as const;

export const roomIdSchema = z.string().regex(/^\d{4}$/);

export const streamIdSchema = z.string().regex(/^[a-z0-9-]{4,32}$/);

export const MOQ_RELAY_URL = "https://draft-18.cloudflare.mediaoverquic.com";

export const broadcastPath = (streamId: string) => `karaokebu/${streamId}`;
