import { hcWithType } from "backend/client";

// backend (Cloudflare Workers) の型付き RPC クライアント
export const api = hcWithType(
  import.meta.env.VITE_API_URL ?? "http://localhost:8787",
);
