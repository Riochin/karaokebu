import { parseServerMessage, type ClientMessage, type ServerMessage } from "room-protocol";

export type ConnectionStatus = "connecting" | "open" | "reconnecting" | "replaced";

export type RoomSocket = {
  send: (message: ClientMessage) => void;
  dispose: () => void;
};

const REPLACED_CODE = 4000;
const MAX_RETRY_DELAY_MS = 8000;

export const createRoomSocket = ({
  url,
  onOpen,
  onMessage,
  onStatus,
}: {
  url: string;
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
      if (event.code === REPLACED_CODE) {
        onStatus("replaced");
        return;
      }
      attempt++;
      onStatus("reconnecting");
      retryTimer = setTimeout(connect, Math.min(500 * 2 ** attempt, MAX_RETRY_DELAY_MS));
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
