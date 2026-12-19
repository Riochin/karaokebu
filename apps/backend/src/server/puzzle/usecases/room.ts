import type { Game, Pinch, Roster } from "#/server/puzzle/domain/game.ts";

export type OwnerRole = "admin" | "publisher";

export type Room = {
  readonly game: () => Game;
  readonly saveGame: (game: Game) => void;
  readonly roster: () => Roster;
  readonly saveRoster: (roster: Roster) => void;
  readonly connectedTileIds: () => Set<string>;
  readonly disconnectTile: (id: string, reason: string) => void;
  readonly broadcast: () => void;
  readonly pinches: () => Pinch[];
  readonly savePinches: (pinches: Pinch[]) => void;
  readonly scheduleJudge: (at: number) => void;
  readonly ownerSecret: (role: OwnerRole) => string | undefined;
  readonly saveOwnerSecret: (role: OwnerRole, secret: string) => void;
  readonly imageVersion: () => number | undefined;
  readonly saveImage: (image: { bytes: ArrayBuffer; type: string }) => number;
};
