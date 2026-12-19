import { layoutProblems, normalizeLayout, type Placement } from "tiling-puzzle";

import type { Room } from "#/server/puzzle/usecases/room.ts";

export class ArrangeLayoutUsecase {
  private readonly room: Room;

  public constructor(room: Room) {
    this.room = room;
  }

  public execute(placements: readonly Placement[]) {
    const game = this.room.game();
    const { puzzle } = game;
    if (!puzzle || game.phase === "lobby" || puzzle.image.kind !== "live") {
      return;
    }
    const ids = new Set(placements.map((p) => p.id));
    const specs = new Map(this.room.roster().map((t) => [t.id, t.device.spec]));
    if (
      ids.size !== placements.length ||
      ids.size !== puzzle.placements.length ||
      puzzle.placements.some((p) => !ids.has(p.id) || !specs.has(p.id)) ||
      layoutProblems(placements, specs).size > 0
    ) {
      return;
    }
    this.room.savePinches([]);
    this.room.saveGame({
      ...game,
      judgement: null,
      links: [],
      phase: "playing",
      puzzle: { ...puzzle, placements: normalizeLayout(placements, specs), startedAt: Date.now() },
      solvedAt: null,
    });
    this.room.broadcast();
  }
}
