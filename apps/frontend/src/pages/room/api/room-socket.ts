import { hc } from "hono/client";
import {
  CLOSE_CODE,
  parseServerMessage,
  type ClientMessage,
  type ServerMessage,
} from "room-protocol";

import type { AppType } from "backend";

export type ConnectionStatus = "connecting" | "open" | "reconnecting" | "replaced" | "rejected";

export type RoomSocket = {
  send: (message: ClientMessage) => void;
  dispose: () => void;
};

export const createRoomSocket = ({
  roomId,
  onOpen,
  onMessage,
  onStatus,
}: {
  roomId: string;
  onOpen: () => void;
  onMessage: (message: ServerMessage) => void;
  onStatus: (status: ConnectionStatus) => void;
}): RoomSocket => {
  let socket: WebSocket | null = null;
  let disposed = false;
  let attempt = 0;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;

  const connect = () => {
    onStatus(attempt === 0 ? "connecting" : "reconnecting");
    const url = hc<AppType>(window.location.origin).api.rooms[":roomId"].ws.$url({
      param: { roomId },
    });
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(url);
    socket = ws;
    ws.addEventListener("open", () => {
      attempt = 0;
      onStatus("open");
      onOpen();
    });
    ws.addEventListener("message", (event) => {
      const message = typeof event.data === "string" ? parseServerMessage(event.data) : undefined;
      if (message) {
        onMessage(message);
      }
    });
    ws.addEventListener("close", (event) => {
      if (disposed || socket !== ws) {
        return;
      }
      if (event.code === CLOSE_CODE.replaced || event.code === CLOSE_CODE.rejected) {
        onStatus(event.code === CLOSE_CODE.replaced ? "replaced" : "rejected");
        return;
      }
      attempt++;
      onStatus("reconnecting");
      retryTimer = setTimeout(connect, Math.min(500 * 2 ** attempt, 8000));
    });
  };

  connect();

  return {
    dispose: () => {
      disposed = true;
      if (retryTimer !== null) {
        clearTimeout(retryTimer);
      }
      socket?.close(1000, "bye");
    },
    send: (message) => {
      if (socket?.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify(message));
      }
    },
  };
};
