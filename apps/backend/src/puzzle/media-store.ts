import { PUZZLE_LIMITS } from "websocket-contract";
import { z } from "zod";

const imageMetaSchema = z.object({
  chunks: z.number().int().positive(),
  type: z.string(),
  version: z.number().int().positive(),
});

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export const readImageMeta = (kv: SyncKvStorage) =>
  imageMetaSchema.safeParse(kv.get("imageMeta")).data;

export const handleImageRequest = async (
  kv: SyncKvStorage,
  request: Request,
): Promise<Response> => {
  const previous = readImageMeta(kv);
  if (request.method === "GET") {
    const chunks = previous
      ? Array.from({ length: previous.chunks }, (_, i) => kv.get<ArrayBuffer>(`image:${i}`))
      : [];
    if (!previous || chunks.some((chunk) => chunk === undefined)) {
      return new Response("No image", { status: 404 });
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
  if (!IMAGE_TYPES.has(type)) {
    return new Response("Unsupported image type", { status: 415 });
  }
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength === 0 || bytes.byteLength > PUZZLE_LIMITS.imageBytes) {
    return new Response("Image is too large", { status: 413 });
  }
  const chunks = Math.ceil(bytes.byteLength / PUZZLE_LIMITS.mediaChunkBytes);
  for (let i = 0; i < chunks; i++) {
    const offset = i * PUZZLE_LIMITS.mediaChunkBytes;
    kv.put(`image:${i}`, bytes.slice(offset, offset + PUZZLE_LIMITS.mediaChunkBytes));
  }
  for (let i = chunks; i < (previous?.chunks ?? 0); i++) {
    kv.delete(`image:${i}`);
  }
  const meta = { chunks, type, version: (previous?.version ?? 0) + 1 };
  kv.put("imageMeta", meta);
  return Response.json({ version: meta.version });
};
