import { isPlaced, withoutTile } from "#/server/puzzle/domain/game.ts";

import type { Room } from "#/server/puzzle/usecases/room.ts";

export class RemoveTileUsecase {
  private readonly room: Room;

  public constructor(room: Room) {
    this.room = room;
  }

  public execute(id: string) {
    const game = this.room.game();
    const roster = this.room.roster().filter((t) => t.id !== id);
    this.room.saveRoster(roster);
    this.room.disconnectTile(id, "removed by the admin");
    if (game.puzzle && isPlaced(game, id)) {
      this.room.savePinches([]);
      this.room.saveGame(withoutTile(game, game.puzzle, { id, roster }));
    }
    this.room.broadcast();
  }
}
