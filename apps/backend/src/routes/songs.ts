import { Hono } from "hono";
import { z } from "zod";

import { validator } from "#/lib/validator.ts";

// スキーマはリクエストごとに作り直さないようモジュールスコープで 1 回だけ定義する
const songInput = z.object({
  artist: z.string().trim().min(1).max(100),
  title: z.string().trim().min(1).max(100),
});

// TypeScript の型チェック負荷を抑えるため .extend() ではなく .shape を spread する
const song = z.object({
  id: z.uuid(),
  ...songInput.shape,
});

type Song = z.infer<typeof song>;

const listQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(100).optional(),
});

const idParam = song.pick({ id: true });

// 永続化は未実装。isolate ごとのメモリに持つため再起動で消える
const songs: Song[] = [
  { artist: "高橋洋子", id: "0b6f1c2e-3c5a-4f3e-9d6a-1f2e3d4c5b6a", title: "残酷な天使のテーゼ" },
  { artist: "LiSA", id: "6a1d7c3b-8e2f-4b9a-a5c4-7d8e9f0a1b2c", title: "紅蓮華" },
];

export const songsRoute = new Hono()
  .get("/", validator("query", listQuery), (c) => {
    const { q, limit } = c.req.valid("query");
    const keyword = q?.toLowerCase();
    const matched = keyword
      ? songs.filter(
          (s) =>
            s.title.toLowerCase().includes(keyword) || s.artist.toLowerCase().includes(keyword),
        )
      : songs;
    return c.json({ songs: matched.slice(0, limit) });
  })
  .get("/:id", validator("param", idParam), (c) => {
    const { id } = c.req.valid("param");
    const found = songs.find((s) => s.id === id);
    if (!found) {
      return c.json({ error: "Song not found" }, 404);
    }
    return c.json(found);
  })
  .post("/", validator("json", songInput), (c) => {
    const created: Song = { id: crypto.randomUUID(), ...c.req.valid("json") };
    songs.push(created);
    return c.json(created, 201);
  });
