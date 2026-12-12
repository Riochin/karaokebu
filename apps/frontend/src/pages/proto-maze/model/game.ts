import { cellAt } from "#/pages/proto-maze/lib/build-maze.ts";

import type { Maze } from "#/pages/proto-maze/model/maze.ts";

type Point = {
  x: number;
  y: number;
};

type Grab = Point & {
  key: string;
  player: number;
};

export type Player = {
  color: string;
  finishedAt: number | null;
  label: string;
  trail: number[];
};

export type Game = {
  grabs: Grab[];
  players: Player[];
  startedAt: number | null;
};

export type PointerInput = {
  key: string;
  time: number;
  x: number;
  y: number;
};

export const playerPalette = [
  { color: "#ff5a5f", label: "赤" },
  { color: "#3fa7ff", label: "青" },
];

export const createGame = (maze: Maze): Game => ({
  grabs: [],
  players: maze.starts.map((start, index) => {
    const look = playerPalette.at(index % playerPalette.length);
    return {
      color: look?.color ?? "#fff",
      finishedAt: null,
      label: look?.label ?? `${index + 1}`,
      trail: [start],
    };
  }),
  startedAt: null,
});

export const headOf = (player: Player) => player.trail.at(-1) ?? -1;

export const winnerOf = (game: Game) =>
  game.players
    .filter((player) => player.finishedAt !== null)
    .toSorted((a, b) => (a.finishedAt ?? 0) - (b.finishedAt ?? 0))
    .at(0);

const step = (
  { game, maze }: { game: Game; maze: Maze },
  player: Player,
  { cell, time }: { cell: number; time: number },
) => {
  const head = headOf(player);
  if (cell === head) {
    return;
  }
  if (cell === player.trail.at(-2)) {
    player.trail.pop();
    return;
  }
  if (!maze.cells.at(head)?.links.includes(cell)) {
    return;
  }
  player.trail.push(cell);
  game.startedAt ??= time;
  if (cell === maze.goal) {
    player.finishedAt = time;
  }
};

const choosePlayer = (game: Game, maze: Maze, cell: number) => {
  const held = new Set(game.grabs.map((grab) => grab.player));
  const free = [...game.players.entries()].filter(([index]) => !held.has(index));
  return (
    free.find(([, player]) => headOf(player) === cell) ??
    free.find(([, player]) => maze.cells.at(headOf(player))?.links.includes(cell))
  );
};

export const pressPointer = (game: Game, maze: Maze, input: PointerInput) => {
  const cell = cellAt(maze, input.x, input.y);
  if (winnerOf(game) || cell < 0) {
    return;
  }
  const chosen = choosePlayer(game, maze, cell);
  if (!chosen) {
    return;
  }
  const [index, player] = chosen;
  game.grabs.push({ key: input.key, player: index, x: input.x, y: input.y });
  step({ game, maze }, player, { cell, time: input.time });
};

export const movePointer = (game: Game, maze: Maze, input: PointerInput) => {
  const grab = game.grabs.find((candidate) => candidate.key === input.key);
  const player = grab && game.players.at(grab.player);
  if (!grab || !player) {
    return;
  }
  const distance = Math.hypot(input.x - grab.x, input.y - grab.y);
  const samples = Math.max(1, Math.ceil(distance / (maze.cellSize / 4)));
  for (let sample = 1; sample <= samples && !winnerOf(game); sample += 1) {
    const ratio = sample / samples;
    const cell = cellAt(
      maze,
      grab.x + (input.x - grab.x) * ratio,
      grab.y + (input.y - grab.y) * ratio,
    );
    if (cell >= 0) {
      step({ game, maze }, player, { cell, time: input.time });
    }
  }
  grab.x = input.x;
  grab.y = input.y;
};

export const releasePointer = (game: Game, key: string) => {
  game.grabs = game.grabs.filter((grab) => grab.key !== key);
};
