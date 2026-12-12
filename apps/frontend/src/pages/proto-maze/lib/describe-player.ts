import { headOf, winnerOf, type Game } from "#/pages/proto-maze/model/game.ts";

import type { Maze } from "#/pages/proto-maze/model/maze.ts";

export const describePlayer = (
  { game, maze }: { game: Game; maze: Maze },
  index: number,
  now: number,
) => {
  const player = game.players.at(index);
  if (!player) {
    return "";
  }
  const end = player.finishedAt ?? winnerOf(game)?.finishedAt ?? now;
  const seconds = game.startedAt === null ? 0 : (end - game.startedAt) / 1000;
  if (player.finishedAt !== null) {
    return `${player.label}: ゴール ${seconds.toFixed(1)} 秒`;
  }
  const remaining = maze.distances.at(headOf(player)) ?? 0;
  return `${player.label}: 残り ${remaining} マス / ${seconds.toFixed(1)} 秒`;
};
