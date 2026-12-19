import { addLinks, countGroups, resolvePinches } from "tiling-puzzle";

import type { Room } from "#/server/puzzle/usecases/room.ts";

export class JudgePinchesUsecase {
  private readonly room: Room;

  public constructor(room: Room) {
    this.room = room;
  }

  public execute() {
    const game = this.room.game();
    const strokes = this.room.pinches();
    this.room.savePinches([]);
    if (game.phase !== "playing" || !game.puzzle || strokes.length === 0) {
      return;
    }
    const { placements } = game.puzzle;
    const specs = new Map(this.room.roster().map((t) => [t.id, t.device.spec]));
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
    this.room.saveGame({
      ...game,
      judgement: { at: now, remaining, results },
      links,
      phase: remaining === 0 ? "solved" : "playing",
      solvedAt: remaining === 0 ? now + 800 : null,
    });
    this.room.broadcast();
  }
}
