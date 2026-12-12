export type ConnectionStatus = "connecting" | "open" | "reconnecting" | "replaced" | "rejected";

export type RealtimeSocket<Out> = {
  send: (message: Out) => void;
  dispose: () => void;
};

export const createRealtimeSocket = <In, Out>({
  url,
  parse,
  closeCodes,
  onOpen,
  onMessage,
  onStatus,
}: {
  url: () => URL;
  parse: (raw: string) => In | undefined;
  closeCodes: { replaced: number; rejected: number };
  onOpen: () => void;
  onMessage: (message: In) => void;
  onStatus: (status: ConnectionStatus) => void;
}): RealtimeSocket<Out> => {
  let socket: WebSocket | null = null;
  let disposed = false;
  let attempt = 0;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;

  const connect = () => {
    onStatus(attempt === 0 ? "connecting" : "reconnecting");
    const target = url();
    target.protocol = target.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(target);
    socket = ws;
    ws.addEventListener("open", () => {
      attempt = 0;
      onStatus("open");
      onOpen();
    });
    ws.addEventListener("message", (event) => {
      const message = typeof event.data === "string" ? parse(event.data) : undefined;
      if (message !== undefined) {
        onMessage(message);
      }
    });
    ws.addEventListener("close", (event) => {
      if (disposed || socket !== ws) {
        return;
      }
      if (event.code === closeCodes.replaced || event.code === closeCodes.rejected) {
        onStatus(event.code === closeCodes.replaced ? "replaced" : "rejected");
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

export type ClockSample = { sentAt: number; receivedAt: number; serverTime: number };

export const estimateClockOffset = (samples: readonly ClockSample[]): number | null => {
  const best = samples
    .toSorted((a, b) => a.receivedAt - a.sentAt - (b.receivedAt - b.sentAt))
    .at(0);
  return best ? best.serverTime - (best.sentAt + best.receivedAt) / 2 : null;
};
