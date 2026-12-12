import { createRandom } from "#/pages/proto-maze/lib/random.ts";

import type { Maze, MazeCell, MazeGrid, Side } from "#/pages/proto-maze/model/maze.ts";
import type { Rect } from "#/shared/lib/tiles/index.ts";

type Neighbor = {
  bridge: boolean;
  cell: number;
  side: Side;
};

type Link = Neighbor & {
  from: number;
};

type MazeOptions = {
  cellSize: number;
  players: number;
  screens: Rect[];
  seed: number;
};

const maxBridgeGap = 25;
const bridgesPerBorder = 2;
const allSides: Side[] = ["north", "east", "south", "west"];
const opposite: Record<Side, Side> = {
  east: "west",
  north: "south",
  south: "north",
  west: "east",
};

const layoutGrids = (screens: Rect[], cellSize: number) => {
  const cells: MazeCell[] = [];
  const grids: MazeGrid[] = screens.map((screen, screenIndex) => {
    const cols = Math.floor(screen.width / cellSize);
    const rows = Math.floor(screen.height / cellSize);
    const grid = {
      cols,
      first: cells.length,
      rows,
      x: screen.x + (screen.width - cols * cellSize) / 2,
      y: screen.y + (screen.height - rows * cellSize) / 2,
    };
    for (let index = 0; index < cols * rows; index += 1) {
      cells.push({
        bridges: [],
        inMaze: false,
        links: [],
        screenIndex,
        walls: [...allSides],
        x: grid.x + (index % cols) * cellSize,
        y: grid.y + Math.floor(index / cols) * cellSize,
      });
    }
    return grid;
  });
  return { cells, grids };
};

const innerLinks = (grid: MazeGrid): Link[] =>
  Array.from({ length: grid.cols * grid.rows }, (_, offset) => {
    const from = grid.first + offset;
    const col = offset % grid.cols;
    const row = Math.floor(offset / grid.cols);
    return [
      ...(col + 1 < grid.cols
        ? [{ bridge: false, cell: from + 1, from, side: "east" as const }]
        : []),
      ...(row + 1 < grid.rows
        ? [{ bridge: false, cell: from + grid.cols, from, side: "south" as const }]
        : []),
    ];
  }).flat();

const overlaps = (startA: number, startB: number, size: number) =>
  Math.min(startA, startB) + size - Math.max(startA, startB) >= size / 2;

const pairs = (countA: number, countB: number) =>
  Array.from({ length: countA * countB }, (_, index) => [
    Math.floor(index / countB),
    index % countB,
  ]);

const bridgeLinks = (from: MazeGrid, to: MazeGrid, cellSize: number): Link[] => {
  const links: Link[] = [];
  const gapX = to.x - (from.x + from.cols * cellSize);
  if (gapX >= 0 && gapX <= maxBridgeGap) {
    for (const [fromRow = 0, toRow = 0] of pairs(from.rows, to.rows)) {
      if (overlaps(from.y + fromRow * cellSize, to.y + toRow * cellSize, cellSize)) {
        links.push({
          bridge: true,
          cell: to.first + toRow * to.cols,
          from: from.first + fromRow * from.cols + from.cols - 1,
          side: "east",
        });
      }
    }
  }
  const gapY = to.y - (from.y + from.rows * cellSize);
  if (gapY >= 0 && gapY <= maxBridgeGap) {
    for (const [fromCol = 0, toCol = 0] of pairs(from.cols, to.cols)) {
      if (overlaps(from.x + fromCol * cellSize, to.x + toCol * cellSize, cellSize)) {
        links.push({
          bridge: true,
          cell: to.first + toCol,
          from: from.first + (from.rows - 1) * from.cols + fromCol,
          side: "south",
        });
      }
    }
  }
  return links;
};

const pickSome = <T>(items: T[], count: number, random: () => number) => {
  const pool = [...items];
  const picked: T[] = [];
  while (pool.length > 0 && picked.length < count) {
    const index = Math.floor(random() * pool.length);
    picked.push(...pool.splice(index, 1));
  }
  return picked;
};

const findNeighbors = (
  { cells, grids }: { cells: MazeCell[]; grids: MazeGrid[] },
  cellSize: number,
  random: () => number,
) => {
  const neighbors: Neighbor[][] = cells.map(() => []);
  const links = [
    ...grids.flatMap((grid) => innerLinks(grid)),
    ...grids.flatMap((from) =>
      grids
        .filter((to) => to !== from)
        .flatMap((to) => pickSome(bridgeLinks(from, to, cellSize), bridgesPerBorder, random)),
    ),
  ];
  for (const { bridge, cell, from, side } of links) {
    neighbors[from]?.push({ bridge, cell, side });
    neighbors[cell]?.push({ bridge, cell: from, side: opposite[side] });
  }
  return neighbors;
};

const collectComponent = (neighbors: Neighbor[][], seen: boolean[], origin: number) => {
  seen[origin] = true;
  const component = [origin];
  for (const current of component) {
    for (const { cell } of neighbors.at(current) ?? []) {
      if (!seen[cell]) {
        seen[cell] = true;
        component.push(cell);
      }
    }
  }
  return component;
};

const largestComponent = (neighbors: Neighbor[][]) => {
  const seen = neighbors.map(() => false);
  let best: number[] = [];
  for (const [origin] of neighbors.entries()) {
    if (!seen[origin]) {
      const component = collectComponent(neighbors, seen, origin);
      if (component.length > best.length) {
        best = component;
      }
    }
  }
  return best;
};

const openPassage = (cells: MazeCell[], from: number, choice: Neighbor) => {
  const source = cells.at(from);
  const target = cells.at(choice.cell);
  if (!source || !target) {
    return;
  }
  source.walls = source.walls.filter((side) => side !== choice.side);
  target.walls = target.walls.filter((side) => side !== opposite[choice.side]);
  source.links.push(choice.cell);
  target.links.push(from);
  if (choice.bridge) {
    source.bridges.push(choice.side);
    target.bridges.push(opposite[choice.side]);
  }
};

const carve = (
  { cells, neighbors }: { cells: MazeCell[]; neighbors: Neighbor[][] },
  component: number[],
  random: () => number,
) => {
  const visited = cells.map(() => false);
  const origin = component[Math.floor(random() * component.length)] ?? -1;
  const stack = [origin];
  visited[origin] = true;
  while (stack.length > 0) {
    const current = stack.at(-1) ?? -1;
    const options = (neighbors.at(current) ?? []).filter(({ cell }) => !visited[cell]);
    const choice = options.at(Math.floor(random() * options.length));
    if (choice) {
      openPassage(cells, current, choice);
      visited[choice.cell] = true;
      stack.push(choice.cell);
    } else {
      stack.pop();
    }
  }
};

const walk = (cells: MazeCell[], origin: number) => {
  const distances = cells.map(() => -1);
  const parents = cells.map(() => -1);
  distances[origin] = 0;
  const queue = [origin];
  let farthest = origin;
  for (const current of queue) {
    const distance = distances[current] ?? 0;
    if (distance > (distances[farthest] ?? 0)) {
      farthest = current;
    }
    for (const next of cells.at(current)?.links ?? []) {
      if (distances[next] === -1) {
        distances[next] = distance + 1;
        parents[next] = current;
        queue.push(next);
      }
    }
  }
  return { distances, farthest, parents };
};

const tracePath = (parents: number[], from: number, to: number) => {
  const path = [to];
  let current = to;
  while (current !== from && current >= 0) {
    current = parents.at(current) ?? -1;
    path.push(current);
  }
  return path.toReversed();
};

export const buildMaze = ({ cellSize, players, screens, seed }: MazeOptions): Maze => {
  const sorted = screens.toSorted((a, b) => a.y - b.y || a.x - b.x);
  const { cells, grids } = layoutGrids(sorted, cellSize);
  const random = createRandom(seed);
  const neighbors = findNeighbors({ cells, grids }, cellSize, random);
  const component = largestComponent(neighbors);
  const empty = { cellSize, cells, distances: [], goal: -1, grids, routes: [], starts: [] };
  if (component.length < 2) {
    return empty;
  }
  for (const index of component) {
    const cell = cells.at(index);
    if (cell) {
      cell.inMaze = true;
    }
  }
  carve({ cells, neighbors }, component, random);

  const first = walk(cells, component[0] ?? -1).farthest;
  const fromFirst = walk(cells, first);
  const diameter = tracePath(fromFirst.parents, first, fromFirst.farthest);
  const last = diameter.length - 1;
  const middle = Math.floor(last / 2);
  const racing = players >= 2;
  const goal = diameter.at(racing ? middle : last) ?? -1;
  return {
    ...empty,
    distances: walk(cells, goal).distances,
    goal,
    routes: racing
      ? [diameter.slice(0, middle + 1), diameter.slice(middle).toReversed()]
      : [diameter],
    starts: racing ? [first, fromFirst.farthest] : [first],
  };
};

export const cellAt = (maze: Maze, x: number, y: number) => {
  for (const grid of maze.grids) {
    const col = Math.floor((x - grid.x) / maze.cellSize);
    const row = Math.floor((y - grid.y) / maze.cellSize);
    if (col >= 0 && col < grid.cols && row >= 0 && row < grid.rows) {
      return grid.first + row * grid.cols + col;
    }
  }
  return -1;
};
