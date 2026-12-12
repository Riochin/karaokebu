import { DurableObject } from "cloudflare:workers";
import {
  deviceSchema,
  parseClientMessage,
  type ClientMessage,
  type ServerMessage,
} from "room-protocol";
import { z } from "zod";

const attachmentSchema = z.object({
  device: deviceSchema.nullable(),
  holdsBall: z.boolean(),
});

type Attachment = z.infer<typeof attachmentSchema>;

const EMPTY: Attachment = { device: null, holdsBall: false };

const readAttachment = (ws: WebSocket): Attachment =>
  attachmentSchema.safeParse(ws.deserializeAttachment()).data ?? EMPTY;

const writeAttachment = (ws: WebSocket, attachment: Attachment) => {
  ws.serializeAttachment(attachment);
};

const send = (ws: WebSocket, message: ServerMessage) => {
  try {
    ws.send(JSON.stringify(message));
  } catch (error) {
    console.warn("Failed to send to a room socket", error);
  }
};

export class Room extends DurableObject<Env> {
  public override fetch(request: Request): Response {
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return new Response("Expected WebSocket upgrade", { status: 426 });
    }
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    writeAttachment(server, EMPTY);
    return new Response(null, { status: 101, webSocket: client });
  }

  public override webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== "string") {
      return;
    }
    const message = parseClientMessage(raw);
    if (message) {
      this.handle(ws, message);
    }
  }

  public override webSocketClose(ws: WebSocket) {
    this.broadcastRoom(ws);
  }

  public override webSocketError(ws: WebSocket) {
    this.broadcastRoom(ws);
  }

  private handle(ws: WebSocket, message: ClientMessage) {
    switch (message.type) {
      case "hello": {
        this.closeStaleSockets(ws, message.device.id);
        writeAttachment(ws, { device: message.device, holdsBall: message.holdsBall });
        this.broadcastRoom();
        return;
      }
      case "device": {
        writeAttachment(ws, { ...readAttachment(ws), device: message.device });
        this.broadcastRoom();
        return;
      }
      case "layout": {
        this.applyLayout(message.poses);
        this.broadcastRoom();
        return;
      }
      case "ping": {
        send(ws, { serverTime: Date.now(), t0: message.t0, type: "pong" });
        return;
      }
      case "handoff": {
        this.relay(ws, message.to, (from) => ({ from, handoff: message.handoff, type: "handoff" }));
        return;
      }
      case "handoff-ack": {
        this.relay(ws, message.to, (from) => ({ from, seq: message.seq, type: "handoff-ack" }));
        return;
      }
      case "take-ball": {
        this.takeBall(ws, message.seq);
        return;
      }
      default: {
        message satisfies never;
      }
    }
  }

  private openSockets(exclude?: WebSocket) {
    return this.ctx
      .getWebSockets()
      .filter((ws) => ws !== exclude && ws.readyState === WebSocket.OPEN);
  }

  private socketOf(deviceId: string) {
    return this.openSockets().find((ws) => readAttachment(ws).device?.id === deviceId);
  }

  private closeStaleSockets(current: WebSocket, deviceId: string) {
    for (const ws of this.openSockets(current)) {
      if (readAttachment(ws).device?.id === deviceId) {
        writeAttachment(ws, EMPTY);
        ws.close(4000, "replaced by a new connection");
      }
    }
  }

  private applyLayout(poses: Extract<ClientMessage, { type: "layout" }>["poses"]) {
    for (const { id, pose } of poses) {
      const ws = this.socketOf(id);
      const attachment = ws && readAttachment(ws);
      if (ws && attachment?.device) {
        writeAttachment(ws, { ...attachment, device: { ...attachment.device, pose } });
      }
    }
  }

  private relay(from: WebSocket, to: string, build: (fromId: string) => ServerMessage) {
    const fromId = readAttachment(from).device?.id;
    const target = this.socketOf(to);
    if (fromId && target) {
      send(target, build(fromId));
    }
  }

  private takeBall(ws: WebSocket, seq: number) {
    const self = readAttachment(ws);
    if (!self.device) {
      return;
    }
    writeAttachment(ws, { ...self, holdsBall: true });
    for (const other of this.openSockets(ws)) {
      const attachment = readAttachment(other);
      if (attachment.holdsBall) {
        writeAttachment(other, { ...attachment, holdsBall: false });
      }
      send(other, { by: self.device.id, seq, type: "ball-taken" });
    }
    this.broadcastRoom();
  }

  private broadcastRoom(exclude?: WebSocket) {
    const sockets = this.openSockets(exclude);
    const devices = sockets.flatMap((ws) => {
      const { device, holdsBall } = readAttachment(ws);
      return device ? [{ ...device, holdsBall }] : [];
    });
    for (const ws of sockets) {
      send(ws, { devices, type: "room" });
    }
  }
}
