import { hc } from "hono/client";

import type { AppType } from "backend";

export const roomSocketUrl = (origin: string, roomId: string) => {
  const url = hc<AppType>(origin).api.rooms[":roomId"].ws.$url({ param: { roomId } });
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  return url.href;
};
