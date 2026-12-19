import { generateLayout } from "tiling-puzzle";
import { PUZZLE_LIMITS, type PuzzleClientMessage } from "websocket-contract";

import type { Room } from "#/server/puzzle/usecases/room.ts";

export class StartGameUsecase {
  private readonly room: Room;

  public constructor(room: Room) {
    this.room = room;
  }

  public execute({ image, mediaAspect }: Extract<PuzzleClientMessage, { type: "start" }>) {
    const connected = this.room.connectedTileIds();
    const tiles = this.room.roster().filter((t) => connected.has(t.id));
    if (
      tiles.length < PUZZLE_LIMITS.minTiles ||
      tiles.length > PUZZLE_LIMITS.maxTiles ||
      tiles.some((t) => !t.ready) ||
      (image.kind === "upload" && this.room.imageVersion() !== image.version)
    ) {
      return;
    }
    this.room.saveRoster(tiles);
    this.room.savePinches([]);
    this.room.saveGame({
      judgement: null,
      links: [],
      phase: "playing",
      puzzle: {
        image,
        mediaAspect,
        placements: generateLayout(
          tiles.map((t) => ({ id: t.id, spec: t.device.spec })),
          Math.random,
          mediaAspect,
        ),
        startedAt: Date.now(),
      },
      solvedAt: null,
      streamStopped: image.kind === "live" && this.room.game().streamStopped,
    });
    this.room.broadcast();
  }
}
