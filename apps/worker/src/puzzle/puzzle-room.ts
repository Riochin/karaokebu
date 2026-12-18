import { DurableObject } from "cloudflare:workers";
import { CLOSE_CODE } from "room-protocol";
import {
  addLinks,
  countGroups,
  EDGES,
  extendLayout,
  generateLayout,
  isConnectedLayout,
  parsePuzzleClientMessage,
  PUZZLE_LIMITS,
  resolvePinches,
  puzzleStateSchema,
  shrinkLayout,
  tileDeviceSchema,
  type PuzzleClientMessage,
  type PuzzleServerMessage,
  type PinchStroke,
  type PuzzleState,
  type TileDevice,
} from "tiling-puzzle";
import { z } from "zod";

const attachmentSchema = z.discriminatedUnion("role", [
  z.object({ role: z.literal("none") }),
  z.object({ role: z.literal("admin") }),
  z.object({ id: z.uuid(), role: z.literal("tile") }),
]);

type Attachment = z.infer<typeof attachmentSchema>;

const rosterSchema = z.array(
  z.object({ device: tileDeviceSchema, id: z.uuid(), secret: z.string() }),
);

type Roster = z.infer<typeof rosterSchema>;

const gameSchema = puzzleStateSchema.pick({
  judgement: true,
  links: true,
  phase: true,
  puzzle: true,
  solvedAt: true,
});

type Game = z.infer<typeof gameSchema>;

const pinchesSchema = z.array(
  z.object({
    deviceId: z.uuid(),
    edge: z.enum(EDGES),
    endAt: z.number(),
    startAt: z.number(),
  }),
);

const imageMetaSchema = z.object({ type: z.string(), version: z.number().int().positive() });

const LOBBY: Game = {
  judgement: null,
  links: [],
  phase: "lobby",
  puzzle: null,
  solvedAt: null,
};
const JUDGE_DELAY_MS = 700;
const EFFECT_LEAD_MS = 800;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const readAttachment = (ws: WebSocket): Attachment =>
  attachmentSchema.safeParse(ws.deserializeAttachment()).data ?? { role: "none" };

const send = (ws: WebSocket, message: PuzzleServerMessage) => {
  try {
    ws.send(JSON.stringify(message));
  } catch (error) {
    console.warn("Failed to send to a puzzle socket", error);
  }
};

const withoutTile = (
  game: Game,
  puzzle: NonNullable<Game["puzzle"]>,
  { id, roster }: { id: string; roster: Roster },
): Game => {
  const specs = new Map(roster.map((t) => [t.id, t.device.spec]));
  const kept = shrinkLayout(puzzle.placements, specs, id);
  if (kept.length < PUZZLE_LIMITS.minTiles) {
    return LOBBY;
  }
  if (!isConnectedLayout(kept, specs)) {
    return {
      judgement: null,
      links: [],
      phase: "playing",
      puzzle: {
        ...puzzle,
        placements: generateLayout(
          roster.flatMap((t) =>
            kept.some((p) => p.id === t.id) ? [{ id: t.id, spec: t.device.spec }] : [],
          ),
          Math.random,
        ),
      },
      solvedAt: null,
    };
  }
  const links = game.links.filter((l) => l.a !== id && l.b !== id);
  const solved =
    countGroups(
      kept.map((p) => p.id),
      links,
    ) === 1;
  return {
    ...game,
    links,
    phase: solved ? "solved" : "playing",
    puzzle: { ...puzzle, placements: kept },
    solvedAt: solved ? (game.solvedAt ?? Date.now()) : null,
  };
};

export class PuzzleRoom extends DurableObject<Env> {
  public override async fetch(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname.endsWith("/image")) {
      const res = await this.handleImage(request);
      return res;
    }
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return new Response("Expected WebSocket upgrade", { status: 426 });
    }
    const { 0: client, 1: server } = new WebSocketPair();
    const full = this.ctx.getWebSockets().length >= PUZZLE_LIMITS.sockets;
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ role: "none" } satisfies Attachment);
    if (full) {
      server.close(CLOSE_CODE.rejected, "room is full");
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  public override webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== "string" || raw.length > PUZZLE_LIMITS.messageBytes) {
      return;
    }
    const message = parsePuzzleClientMessage(raw);
    if (message && (message.type === "hello" || readAttachment(ws).role !== "none")) {
      this.handle(ws, message);
    }
  }

  public override webSocketClose(ws: WebSocket) {
    this.leave(ws);
  }

  public override webSocketError(ws: WebSocket) {
    this.leave(ws);
  }

  public override alarm() {
    const game = this.game();
    const strokes = pinchesSchema.safeParse(this.ctx.storage.kv.get("pinches")).data ?? [];
    this.ctx.storage.kv.delete("pinches");
    if (game.phase !== "playing" || !game.puzzle || strokes.length === 0) {
      return;
    }
    const { placements } = game.puzzle;
    const specs = new Map(this.roster().map((t) => [t.id, t.device.spec]));
    const results = resolvePinches(placements, specs, strokes);
    const links = addLinks(
      game.links,
      results.flatMap(({ outcome, strokes: [a, b] }) =>
        outcome === "linked" ? [{ a: a.deviceId, b: b.deviceId }] : [],
      ),
    );
    const remaining =
      countGroups(
        placements.map((p) => p.id),
        links,
      ) - 1;
    const now = Date.now();
    this.saveGame({
      ...game,
      judgement: { at: now, remaining, results },
      links,
      phase: remaining === 0 ? "solved" : "playing",
      solvedAt: remaining === 0 ? now + EFFECT_LEAD_MS : null,
    });
    this.broadcast();
  }

  private handle(ws: WebSocket, message: PuzzleClientMessage) {
    const attachment = readAttachment(ws);
    switch (message.type) {
      case "hello": {
        if (message.role === "admin") {
          this.joinAdmin(ws, message.secret);
        } else {
          this.joinTile(ws, message);
        }
        return;
      }
      case "ping": {
        send(ws, { serverTime: Date.now(), t0: message.t0, type: "pong" });
        return;
      }
      case "device": {
        if (attachment.role === "tile" && !this.inPuzzle(attachment.id)) {
          this.saveRoster(
            this.roster().map((t) =>
              t.id === attachment.id ? { device: message.device, id: t.id, secret: t.secret } : t,
            ),
          );
          this.broadcast();
        }
        return;
      }
      case "start": {
        if (attachment.role === "admin") {
          this.start(message.image);
        }
        return;
      }
      case "reset": {
        if (attachment.role === "admin") {
          this.reset();
        }
        return;
      }
      case "enter": {
        if (attachment.role === "tile") {
          this.enter(attachment.id);
        }
        return;
      }
      case "remove": {
        if (attachment.role === "admin") {
          this.remove(message.id);
        }
        return;
      }
      case "pinch": {
        if (attachment.role === "tile" && this.game().phase === "playing") {
          this.recordPinch({ deviceId: attachment.id, ...message.stroke });
        }
        return;
      }
      default: {
        message satisfies never;
      }
    }
  }

  private game(): Game {
    return gameSchema.safeParse(this.ctx.storage.kv.get("game")).data ?? LOBBY;
  }

  private saveGame(game: Game) {
    this.ctx.storage.kv.put("game", game);
  }

  private roster(): Roster {
    return rosterSchema.safeParse(this.ctx.storage.kv.get("roster")).data ?? [];
  }

  private saveRoster(roster: Roster) {
    this.ctx.storage.kv.put("roster", roster);
  }

  private openSockets(exclude?: WebSocket) {
    return this.ctx
      .getWebSockets()
      .filter((ws) => ws !== exclude && ws.readyState === WebSocket.OPEN);
  }

  private joinAdmin(ws: WebSocket, secret: string) {
    const owner = this.ctx.storage.kv.get<string>("adminSecret");
    if (owner !== undefined && owner !== secret) {
      ws.close(CLOSE_CODE.rejected, "this room already has an admin");
      return;
    }
    this.ctx.storage.kv.put("adminSecret", secret);
    ws.serializeAttachment({ role: "admin" } satisfies Attachment);
    this.broadcast();
  }

  private joinTile(ws: WebSocket, hello: Extract<PuzzleClientMessage, { role: "tile" }>) {
    const roster = this.roster();
    const known = roster.find((t) => t.id === hello.id);
    if (known && known.secret !== hello.secret) {
      ws.close(CLOSE_CODE.rejected, "device id is used by another client");
      return;
    }
    if (!known && this.connectedTileIds(ws).size >= PUZZLE_LIMITS.maxTiles) {
      ws.close(CLOSE_CODE.rejected, "room is full");
      return;
    }
    for (const other of this.openSockets(ws)) {
      const attachment = readAttachment(other);
      if (attachment.role === "tile" && attachment.id === hello.id) {
        other.serializeAttachment({ role: "none" } satisfies Attachment);
        other.close(CLOSE_CODE.replaced, "replaced by a new connection");
      }
    }
    const entry = { device: hello.device, id: hello.id, secret: hello.secret };
    const keepSpec = known && this.inPuzzle(hello.id);
    this.saveRoster(
      known ? roster.map((t) => (t.id === hello.id && !keepSpec ? entry : t)) : [...roster, entry],
    );
    ws.serializeAttachment({ id: hello.id, role: "tile" } satisfies Attachment);
    this.broadcast();
  }

  private leave(ws: WebSocket) {
    const attachment = readAttachment(ws);
    if (attachment.role === "tile" && !this.inPuzzle(attachment.id)) {
      const stillConnected = this.openSockets(ws).some((other) => {
        const a = readAttachment(other);
        return a.role === "tile" && a.id === attachment.id;
      });
      if (!stillConnected) {
        this.saveRoster(this.roster().filter((t) => t.id !== attachment.id));
      }
    }
    this.broadcast(ws);
  }

  private start(image: Extract<PuzzleClientMessage, { type: "start" }>["image"]) {
    const connected = this.connectedTileIds();
    const tiles = this.roster().filter((t) => connected.has(t.id));
    const meta = imageMetaSchema.safeParse(this.ctx.storage.kv.get("imageMeta")).data;
    if (
      tiles.length < PUZZLE_LIMITS.minTiles ||
      tiles.length > PUZZLE_LIMITS.maxTiles ||
      (image.kind === "upload" && meta?.version !== image.version)
    ) {
      return;
    }
    this.saveRoster(tiles);
    this.ctx.storage.kv.delete("pinches");
    this.saveGame({
      judgement: null,
      links: [],
      phase: "playing",
      puzzle: {
        image,
        placements: generateLayout(
          tiles.map((t) => ({ id: t.id, spec: t.device.spec })),
          Math.random,
        ),
        startedAt: Date.now(),
      },
      solvedAt: null,
    });
    this.broadcast();
  }

  private inPuzzle(id: string) {
    return this.game().puzzle?.placements.some((p) => p.id === id) ?? false;
  }

  private enter(id: string) {
    const game = this.game();
    const roster = this.roster();
    const joining = roster.find((t) => t.id === id);
    if (!joining || !game.puzzle || game.puzzle.placements.some((p) => p.id === id)) {
      return;
    }
    const connected = this.connectedTileIds();
    const sameDevice = (device: TileDevice) =>
      device.label === joining.device.label &&
      device.resolution.width === joining.device.resolution.width &&
      device.resolution.height === joining.device.resolution.height &&
      device.spec.bodyWidthMm === joining.device.spec.bodyWidthMm &&
      device.spec.bodyHeightMm === joining.device.spec.bodyHeightMm;
    const absent = roster.find(
      (t) =>
        t.id !== id &&
        !connected.has(t.id) &&
        game.puzzle?.placements.some((p) => p.id === t.id) &&
        sameDevice(t.device),
    );
    if (absent) {
      const renamed = (other: string) => (other === absent.id ? id : other);
      this.saveRoster(roster.filter((t) => t.id !== absent.id));
      this.saveGame({
        ...game,
        links: addLinks(
          [],
          game.links.map((l) => ({ a: renamed(l.a), b: renamed(l.b) })),
        ),
        puzzle: {
          ...game.puzzle,
          placements: game.puzzle.placements.map((p) => ({ ...p, id: renamed(p.id) })),
        },
      });
      this.broadcast();
      return;
    }
    if (game.puzzle.placements.length >= PUZZLE_LIMITS.maxTiles) {
      return;
    }
    const specs = new Map(roster.map((t) => [t.id, t.device.spec]));
    this.saveGame({
      ...game,
      phase: "playing",
      puzzle: {
        ...game.puzzle,
        placements: extendLayout(
          { placements: game.puzzle.placements, specs },
          { id, spec: joining.device.spec },
          Math.random,
        ),
      },
      solvedAt: null,
    });
    this.broadcast();
  }

  private remove(id: string) {
    const game = this.game();
    const roster = this.roster().filter((t) => t.id !== id);
    this.saveRoster(roster);
    for (const ws of this.openSockets()) {
      const attachment = readAttachment(ws);
      if (attachment.role === "tile" && attachment.id === id) {
        ws.serializeAttachment({ role: "none" } satisfies Attachment);
        ws.close(CLOSE_CODE.rejected, "removed by the admin");
      }
    }
    if (game.puzzle?.placements.some((p) => p.id === id)) {
      this.ctx.storage.kv.delete("pinches");
      this.saveGame(withoutTile(game, game.puzzle, { id, roster }));
    }
    this.broadcast();
  }

  private reset() {
    const connected = this.connectedTileIds();
    this.saveRoster(this.roster().filter((t) => connected.has(t.id)));
    this.ctx.storage.kv.delete("pinches");
    this.saveGame(LOBBY);
    this.broadcast();
  }

  private recordPinch(stroke: PinchStroke) {
    const strokes = pinchesSchema.safeParse(this.ctx.storage.kv.get("pinches")).data ?? [];
    this.ctx.storage.kv.put(
      "pinches",
      [...strokes, stroke].slice(-PUZZLE_LIMITS.pinchesPerJudgement),
    );
    this.ctx.storage.setAlarm(Date.now() + JUDGE_DELAY_MS).catch((error: unknown) => {
      console.error("Failed to schedule judging", error);
    });
  }

  private connectedTileIds(exclude?: WebSocket) {
    return new Set(
      this.openSockets(exclude).flatMap((ws) => {
        const attachment = readAttachment(ws);
        return attachment.role === "tile" ? [attachment.id] : [];
      }),
    );
  }

  private broadcast(exclude?: WebSocket) {
    const sockets = this.openSockets(exclude);
    const connected = this.connectedTileIds(exclude);
    const state: PuzzleState = {
      ...this.game(),
      adminConnected: sockets.some((ws) => readAttachment(ws).role === "admin"),
      tiles: this.roster().map(({ device: { label, resolution, sizeSource, spec }, id }) => ({
        connected: connected.has(id),
        id,
        label,
        resolution,
        sizeSource,
        spec,
      })),
    };
    for (const ws of sockets) {
      if (readAttachment(ws).role !== "none") {
        send(ws, { ...state, type: "state" });
      }
    }
  }

  private async handleImage(request: Request): Promise<Response> {
    if (request.method === "GET") {
      const meta = imageMetaSchema.safeParse(this.ctx.storage.kv.get("imageMeta")).data;
      const bytes = this.ctx.storage.kv.get<ArrayBuffer>("image");
      if (!meta || !bytes) {
        return new Response("No image", { status: 404 });
      }
      return new Response(bytes, {
        headers: { "Cache-Control": "private, max-age=3600", "Content-Type": meta.type },
      });
    }
    const owner = this.ctx.storage.kv.get<string>("adminSecret");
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
    const previous = imageMetaSchema.safeParse(this.ctx.storage.kv.get("imageMeta")).data;
    const meta = { type, version: (previous?.version ?? 0) + 1 };
    this.ctx.storage.kv.put("image", bytes);
    this.ctx.storage.kv.put("imageMeta", meta);
    return Response.json(meta);
  }
}
