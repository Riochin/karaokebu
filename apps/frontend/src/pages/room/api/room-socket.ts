import { hc } from "hono/client";
import { parseServerMessage, type ClientMessage, type ServerMessage } from "room-protocol";

import type { AppType } from "backend";

export type ConnectionStatus = "connecting" | "open" | "reconnecting" | "replaced" | "rejected";

export type RoomSocket = {
  send: (message: ClientMessage) => void;
  dispose: () => void;
};

const CLOSE_STATUS: Partial<Record<number, ConnectionStatus>> = {
  4000: "replaced",
  4003: "rejected",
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
      const terminal = CLOSE_STATUS[event.code];
      if (terminal) {
        onStatus(terminal);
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
