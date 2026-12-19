import { PUZZLE_LIMITS } from "websocket-contract";
import { z } from "zod";

const mediaMetaSchema = z.object({
  chunks: z.number().int().positive(),
  type: z.string(),
  version: z.number().int().positive(),
});

const MEDIA = {
  image: {
    maxBytes: PUZZLE_LIMITS.imageBytes,
    types: new Set(["image/jpeg", "image/png", "image/webp"]),
  },
  video: {
    maxBytes: PUZZLE_LIMITS.videoBytes,
    types: new Set(["video/mp4", "video/webm", "video/quicktime"]),
  },
} as const;

type MediaKind = keyof typeof MEDIA;

export const readMediaMeta = (kv: SyncKvStorage, kind: MediaKind) =>
  mediaMetaSchema.safeParse(kv.get(`${kind}Meta`)).data;

export const handleMediaRequest = async (
  kv: SyncKvStorage,
  request: Request,
  kind: MediaKind,
): Promise<Response> => {
  const previous = readMediaMeta(kv, kind);
  if (request.method === "GET") {
    const chunks = previous
      ? Array.from({ length: previous.chunks }, (_, i) => kv.get<ArrayBuffer>(`${kind}:${i}`))
      : [];
    if (!previous || chunks.some((chunk) => chunk === undefined)) {
      return new Response("No media", { status: 404 });
    }
    return new Response(new Blob(chunks.filter((chunk) => chunk !== undefined)), {
      headers: { "Cache-Control": "private, max-age=3600", "Content-Type": previous.type },
    });
  }
  const owner = kv.get<string>("adminSecret");
  const type = request.headers.get("Content-Type") ?? "";
  if (owner === undefined || request.headers.get("X-Puzzle-Secret") !== owner) {
    return new Response("Forbidden", { status: 403 });
  }
  if (!MEDIA[kind].types.has(type)) {
    return new Response("Unsupported media type", { status: 415 });
  }
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength === 0 || bytes.byteLength > MEDIA[kind].maxBytes) {
    return new Response("Media is too large", { status: 413 });
  }
  const chunks = Math.ceil(bytes.byteLength / PUZZLE_LIMITS.mediaChunkBytes);
  for (let i = 0; i < chunks; i++) {
    const offset = i * PUZZLE_LIMITS.mediaChunkBytes;
    kv.put(`${kind}:${i}`, bytes.slice(offset, offset + PUZZLE_LIMITS.mediaChunkBytes));
  }
  for (let i = chunks; i < (previous?.chunks ?? 0); i++) {
    kv.delete(`${kind}:${i}`);
  }
  const meta = { chunks, type, version: (previous?.version ?? 0) + 1 };
  kv.put(`${kind}Meta`, meta);
  return Response.json({ version: meta.version });
};
