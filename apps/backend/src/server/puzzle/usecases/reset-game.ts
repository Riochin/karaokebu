import { LOBBY } from "#/server/puzzle/domain/game.ts";

import type { Room } from "#/server/puzzle/usecases/room.ts";

export class ResetGameUsecase {
  private readonly room: Room;

  public constructor(room: Room) {
    this.room = room;
  }

  public execute() {
    const connected = this.room.connectedTileIds();
    this.room.saveRoster(this.room.roster().filter((t) => connected.has(t.id)));
    this.room.savePinches([]);
    this.room.saveGame(LOBBY);
    this.room.broadcast();
  }
}
