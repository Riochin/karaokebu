import { PUZZLE_LIMITS, type TileDevice } from "websocket-contract";

import { isPlaced } from "#/server/puzzle/domain/game.ts";

import type { Room } from "#/server/puzzle/usecases/room.ts";

export class JoinTileUsecase {
  private readonly room: Room;

  public constructor(room: Room) {
    this.room = room;
  }

  public execute(hello: { device: TileDevice; id: string; secret: string }):
    | { ok: true }
    | {
        ok: false;
        reason: "room is not open" | "device id is used by another client" | "room is full";
      } {
    if (this.room.ownerSecret("admin") === undefined) {
      return { ok: false, reason: "room is not open" };
    }
    const roster = this.room.roster();
    const known = roster.find((t) => t.id === hello.id);
    if (known && known.secret !== hello.secret) {
      return { ok: false, reason: "device id is used by another client" };
    }
    if (!known && this.room.connectedTileIds().size >= PUZZLE_LIMITS.maxTiles) {
      return { ok: false, reason: "room is full" };
    }
    const entry = {
      device: hello.device,
      id: hello.id,
      ready: known?.ready ?? false,
      secret: hello.secret,
    };
    const keepSpec = known && isPlaced(this.room.game(), hello.id);
    this.room.saveRoster(
      known ? roster.map((t) => (t.id === hello.id && !keepSpec ? entry : t)) : [...roster, entry],
    );
    return { ok: true };
  }
}
