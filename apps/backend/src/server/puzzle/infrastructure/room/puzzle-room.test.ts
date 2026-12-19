import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  MOQ_RELAY_URL,
  parsePuzzleServerMessage,
  type PuzzleServerMessage,
  type TileDevice,
} from "websocket-contract";

import { PuzzleRoom } from "#/server/puzzle/infrastructure/room/puzzle-room.ts";

class FakeSocket {
  public readyState: number = WebSocket.OPEN;
  public readonly received: PuzzleServerMessage[] = [];
  public closedWith: string | null = null;
  private attachment: unknown = { role: "none" };

  public send(raw: string) {
    const message = parsePuzzleServerMessage(raw);
    if (message) {
      this.received.push(message);
    }
  }

  public close(_code: number, reason: string) {
    this.readyState = WebSocket.CLOSED;
    this.closedWith = reason;
  }

  public serializeAttachment(value: unknown) {
    this.attachment = structuredClone(value);
  }

  public deserializeAttachment() {
    return this.attachment;
  }

  public last<T extends PuzzleServerMessage["type"]>(type: T) {
    return this.received.findLast(
      (message): message is Extract<PuzzleServerMessage, { type: T }> => message.type === type,
    );
  }
}

const phone: TileDevice = {
  label: "iPhone 15",
  resolution: { height: 2556, width: 1179 },
  sizeSource: "catalog",
  spec: { bodyHeightMm: 147.6, bodyWidthMm: 71.6, viewHeightMm: 139.8, viewWidthMm: 64.5 },
};

const tileId = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const SECRET = { admin: "admin-secret-0123456789", publisher: "publisher-secret-0123456" };
const RELAY = {
  publish: `${MOQ_RELAY_URL}/publish-token`,
  subscribe: `${MOQ_RELAY_URL}/subscribe-token`,
};

const openRoom = () => {
  const sockets: FakeSocket[] = [];
  const storage = new Map<string, unknown>();
  const ctx = {
    getWebSockets: () => sockets,
    storage: {
      kv: {
        delete: (key: string) => storage.delete(key),
        get: (key: string) => storage.get(key),
        put: (key: string, value: unknown) => {
          storage.set(key, structuredClone(value));
        },
      },
      setAlarm: async () => {},
    },
  };
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- テストに要る DurableObjectState の一部だけを渡す
  const room = new PuzzleRoom(ctx as unknown as DurableObjectState, {
    MOQ_RELAY_PUBLISH_TOKEN: "publish-token",
    MOQ_RELAY_SUBSCRIBE_TOKEN: "subscribe-token",
  });
  const connect = (hello: object) => {
    const ws = new FakeSocket();
    sockets.push(ws);
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- PuzzleRoom が使う WebSocket のメソッドだけを持つ偽物
    const socket = ws as unknown as WebSocket;
    room.webSocketMessage(socket, JSON.stringify({ ...hello, type: "hello" }));
    return {
      send: (message: object) => {
        room.webSocketMessage(socket, JSON.stringify(message));
      },
      ws,
    };
  };
  return {
    admin: () => connect({ role: "admin", secret: SECRET.admin }),
    publisher: (secret = SECRET.publisher) => connect({ role: "publisher", secret }),
    tile: (n: number, ready = true) => {
      const tile = connect({
        device: phone,
        id: tileId(n),
        role: "tile",
        secret: `tile-secret-${n}-0123456789`,
      });
      if (ready) {
        tile.send({ type: "ready" });
      }
      return tile;
    },
  };
};

const start = { image: { id: "aurora", kind: "sample" }, mediaAspect: 1.6, type: "start" };

describe("PuzzleRoom stream plan", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(10_200);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("sends an empty plan to the publisher in the lobby and keeps game state from it", () => {
    const room = openRoom();
    const { ws } = room.publisher();
    room.tile(1);
    expect(ws.received).toEqual([
      { layoutVersion: 0, relayUrl: RELAY.publish, switchAt: 0, tiles: [], type: "plan" },
    ]);
  });

  it("plans every placed tile on start and tells each tile its own track and rotation", () => {
    const room = openRoom();
    const admin = room.admin();
    const publisher = room.publisher();
    const tiles = [room.tile(1), room.tile(2), room.tile(3)];
    admin.send(start);

    const plan = publisher.ws.last("plan");
    const placements = admin.ws.last("state")?.puzzle?.placements ?? [];
    expect(plan?.layoutVersion).toBe(1);
    expect(plan?.switchAt).toBe(11_000);
    expect(plan?.tiles).toEqual(
      placements.map((placement) => ({
        placement,
        resolution: phone.resolution,
        spec: phone.spec,
        track: `tile/${placement.id}`,
      })),
    );
    for (const [index, { ws }] of tiles.entries()) {
      const own = placements.find((p) => p.id === tileId(index + 1));
      expect(ws.last("track")).toEqual({
        layoutVersion: 1,
        relayUrl: RELAY.subscribe,
        switchAt: 11_000,
        track: { name: `tile/${tileId(index + 1)}`, rotation: own?.rotation },
        type: "track",
      });
      expect(JSON.stringify(ws.received)).not.toContain("publish-token");
    }
  });

  it("replans when a tile is removed and empties the plan on reset", () => {
    const room = openRoom();
    const admin = room.admin();
    const publisher = room.publisher();
    room.tile(1);
    room.tile(2);
    const third = room.tile(3);
    admin.send(start);

    vi.setSystemTime(20_700);
    admin.send({ id: tileId(3), type: "remove" });
    expect(third.ws.closedWith).toBe("removed by the admin");
    const shrunk = publisher.ws.last("plan");
    expect(shrunk?.layoutVersion).toBe(2);
    expect(shrunk?.switchAt).toBe(22_000);
    expect(shrunk?.tiles.map((t) => t.track).toSorted()).toEqual([
      `tile/${tileId(1)}`,
      `tile/${tileId(2)}`,
    ]);

    admin.send({ type: "reset" });
    expect(publisher.ws.last("plan")).toMatchObject({ layoutVersion: 3, tiles: [] });
  });

  it("sends the current plan to a tile that joins after start and leaves it out", () => {
    const room = openRoom();
    const admin = room.admin();
    room.tile(1);
    room.tile(2);
    admin.send(start);
    const late = room.tile(4);
    expect(late.ws.last("track")).toEqual({
      layoutVersion: 1,
      relayUrl: RELAY.subscribe,
      switchAt: 11_000,
      track: null,
      type: "track",
    });
  });

  it("gives a tile that enters mid-game a track in a new plan", () => {
    const room = openRoom();
    const admin = room.admin();
    const publisher = room.publisher();
    room.tile(1);
    room.tile(2);
    admin.send(start);
    const late = room.tile(4);
    late.send({ type: "enter" });
    expect(publisher.ws.last("plan")?.tiles).toHaveLength(3);
    expect(late.ws.last("track")).toMatchObject({
      layoutVersion: 2,
      track: { name: `tile/${tileId(4)}` },
    });
  });

  it("does not replan when nothing moves", () => {
    const room = openRoom();
    const admin = room.admin();
    const publisher = room.publisher();
    const tile = room.tile(1);
    room.tile(2);
    admin.send(start);
    tile.send({ device: { ...phone, label: "Other" }, type: "device" });
    tile.send({
      stroke: { edge: "left", endAt: 10_100, offsetMm: 0, startAt: 10_000 },
      type: "pinch",
    });
    expect(publisher.ws.received.filter((m) => m.type === "plan")).toHaveLength(2);
  });

  it("starts only after every connected tile has finished the guide", () => {
    const room = openRoom();
    const admin = room.admin();
    room.tile(1);
    const reading = room.tile(2, false);
    admin.send(start);
    expect(admin.ws.last("state")?.phase).toBe("lobby");
    expect(admin.ws.last("state")?.tiles.map((t) => t.ready)).toEqual([true, false]);

    reading.send({ type: "ready" });
    admin.send(start);
    expect(admin.ws.last("state")?.phase).toBe("playing");
  });

  it("keeps a tile out of a running game until it has finished the guide", () => {
    const room = openRoom();
    const admin = room.admin();
    room.tile(1);
    room.tile(2);
    admin.send(start);
    const late = room.tile(4, false);
    late.send({ type: "enter" });
    expect(admin.ws.last("state")?.puzzle?.placements).toHaveLength(2);

    late.send({ type: "ready" });
    late.send({ type: "enter" });
    expect(admin.ws.last("state")?.puzzle?.placements).toHaveLength(3);
  });

  it("keeps tiles out until an admin has opened the room", () => {
    const room = openRoom();
    const early = room.tile(1);
    expect(early.ws.closedWith).toBe("room is not open");
    expect(early.ws.received).toEqual([]);
    const admin = room.admin();
    const tile = room.tile(2);
    expect(tile.ws.closedWith).toBeNull();
    expect(admin.ws.last("state")?.tiles.map((t) => t.id)).toEqual([tileId(2)]);
  });

  it("tells tiles when the publisher stops the video, until it sends video again", () => {
    const room = openRoom();
    const admin = room.admin();
    const publisher = room.publisher();
    const tile = room.tile(1);
    room.tile(2);
    admin.send({ ...start, image: { kind: "live" } });
    tile.send({ live: false, type: "stream" });
    expect(tile.ws.last("state")?.streamStopped).toBe(false);
    publisher.send({ live: false, type: "stream" });
    expect(tile.ws.last("state")?.streamStopped).toBe(true);
    admin.send({ ...start, image: { kind: "live" } });
    expect(tile.ws.last("state")?.streamStopped).toBe(true);
    publisher.send({ live: true, type: "stream" });
    expect(tile.ws.last("state")?.streamStopped).toBe(false);
    publisher.send({ live: false, type: "stream" });
    admin.send(start);
    expect(tile.ws.last("state")?.streamStopped).toBe(false);
  });

  it("lets only the first publisher secret in", () => {
    const room = openRoom();
    room.publisher();
    const other = room.publisher("someone-else-0123456789");
    expect(other.ws.closedWith).toBe("this room already has a publisher");
    expect(other.ws.received).toEqual([]);
  });
});
