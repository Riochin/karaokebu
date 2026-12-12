import { headOf, winnerOf, type Game } from "#/pages/proto-maze/model/game.ts";

import type { Maze, MazeCell, Side } from "#/pages/proto-maze/model/maze.ts";
import type { Rect, TileFrame } from "#/shared/lib/tiles/index.ts";

type DrawOptions = {
  game: Game | null;
  maze: Maze;
  showRoutes: boolean;
};

const wallColor = "#e8ecf5";
const bridgeColor = "#38e1c6";
const goalColor = "#ffd34d";

const playerColor = (game: Game | null, index: number) =>
  game?.players.at(index)?.color ?? wallColor;

const touches = (cell: MazeCell, size: number, screen: Rect) =>
  cell.x < screen.x + screen.width &&
  cell.x + size > screen.x &&
  cell.y < screen.y + screen.height &&
  cell.y + size > screen.y;

type Pen = {
  ctx: CanvasRenderingContext2D;
  maze: Maze;
};

const centerOf = (maze: Maze, index: number) => {
  const cell = maze.cells.at(index);
  const half = maze.cellSize / 2;
  return cell ? { x: cell.x + half, y: cell.y + half } : { x: 0, y: 0 };
};

const sideOffsets: Record<Side, readonly [number, number, number, number]> = {
  east: [1, 0, 1, 1],
  north: [0, 0, 1, 0],
  south: [0, 1, 1, 1],
  west: [0, 0, 0, 1],
};

const sideLine = (cell: MazeCell, size: number, side: Side) => {
  const [x1, y1, x2, y2] = sideOffsets[side];
  return [cell.x + x1 * size, cell.y + y1 * size, cell.x + x2 * size, cell.y + y2 * size] as const;
};

const tracePolyline = (ctx: CanvasRenderingContext2D, maze: Maze, path: number[]) => {
  ctx.beginPath();
  for (const [order, index] of path.entries()) {
    const { x, y } = centerOf(maze, index);
    if (order === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
};

const pulse = (time: number, offset = 0) => (Math.sin(time / 180 + offset) + 1) / 2;

const drawFloor = (ctx: CanvasRenderingContext2D, maze: Maze, cells: MazeCell[]) => {
  ctx.fillStyle = "rgb(255 255 255 / 8%)";
  for (const cell of cells) {
    if (!cell.inMaze) {
      ctx.fillRect(cell.x + 0.5, cell.y + 0.5, maze.cellSize - 1, maze.cellSize - 1);
    }
  }
};

const drawWalls = (ctx: CanvasRenderingContext2D, maze: Maze, cells: MazeCell[]) => {
  ctx.strokeStyle = wallColor;
  ctx.lineWidth = maze.cellSize * 0.12;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const cell of cells) {
    if (cell.inMaze) {
      for (const side of cell.walls) {
        const [x1, y1, x2, y2] = sideLine(cell, maze.cellSize, side);
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
      }
    }
  }
  ctx.stroke();
};

const drawBridges = (ctx: CanvasRenderingContext2D, maze: Maze, cells: MazeCell[]) => {
  ctx.strokeStyle = bridgeColor;
  ctx.lineWidth = maze.cellSize * 0.2;
  ctx.lineCap = "butt";
  ctx.beginPath();
  const inset = maze.cellSize * 0.2;
  for (const cell of cells) {
    for (const side of cell.bridges) {
      const [x1, y1, x2, y2] = sideLine(cell, maze.cellSize, side);
      const horizontal = y1 === y2;
      ctx.moveTo(x1 + (horizontal ? inset : 0), y1 + (horizontal ? 0 : inset));
      ctx.lineTo(x2 - (horizontal ? inset : 0), y2 - (horizontal ? 0 : inset));
    }
  }
  ctx.stroke();
};

const drawRing = (
  { ctx, maze }: Pen,
  index: number,
  { color, radius }: { color: string; radius: number },
) => {
  const { x, y } = centerOf(maze, index);
  ctx.strokeStyle = color;
  ctx.lineWidth = maze.cellSize * 0.1;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
};

const drawLabel = (
  { ctx, maze }: Pen,
  index: number,
  { color, text }: { color: string; text: string },
) => {
  const { x, y } = centerOf(maze, index);
  ctx.fillStyle = color;
  ctx.font = `700 ${maze.cellSize * 0.55}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
};

const drawPlayers = (pen: Pen, game: Game, time: number) => {
  const { ctx, maze } = pen;
  const size = maze.cellSize;
  for (const [index, player] of game.players.entries()) {
    const start = player.trail.at(0) ?? -1;
    drawRing(pen, start, { color: player.color, radius: size * 0.38 });
    drawLabel(pen, start, { color: player.color, text: "S" });

    ctx.globalAlpha = 0.75;
    ctx.strokeStyle = player.color;
    ctx.lineWidth = size * 0.42;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    tracePolyline(ctx, maze, player.trail);
    ctx.stroke();
    ctx.globalAlpha = 1;

    const head = headOf(player);
    const grabbed = game.grabs.some((grab) => grab.player === index);
    const { x, y } = centerOf(maze, head);
    ctx.fillStyle = player.color;
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = size * 0.08;
    ctx.beginPath();
    ctx.arc(x, y, size * (grabbed ? 0.42 : 0.32), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (!grabbed && player.finishedAt === null) {
      const radius = size * (0.4 + pulse(time, index) * 0.15);
      const headCell = maze.cells.at(head);
      const exits =
        headCell?.links.filter(
          (link) =>
            link !== player.trail.at(-2) &&
            maze.cells.at(link)?.screenIndex !== headCell.screenIndex,
        ) ?? [];
      for (const target of player.trail.length === 1 ? [head, ...exits] : exits) {
        drawRing(pen, target, { color: player.color, radius });
      }
    }
  }
};

const drawResult = (ctx: CanvasRenderingContext2D, screen: Rect, game: Game) => {
  const winner = winnerOf(game);
  if (!winner) {
    return;
  }
  const seconds = ((winner.finishedAt ?? 0) - (game.startedAt ?? 0)) / 1000;
  const fontSize = Math.min(screen.width, screen.height) * 0.16;
  ctx.fillStyle = "rgb(0 0 0 / 55%)";
  ctx.fillRect(screen.x, screen.y, screen.width, screen.height);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = winner.color;
  ctx.font = `700 ${fontSize}px system-ui, sans-serif`;
  const centerX = screen.x + screen.width / 2;
  const centerY = screen.y + screen.height / 2;
  ctx.fillText(
    game.players.length > 1 ? `${winner.label}の勝ち!` : "ゴール!",
    centerX,
    centerY - fontSize * 0.6,
  );
  ctx.fillStyle = "#fff";
  ctx.font = `700 ${fontSize * 0.7}px system-ui, sans-serif`;
  ctx.fillText(`${seconds.toFixed(1)} 秒`, centerX, centerY + fontSize * 0.6);
};

export const drawMaze = (
  ctx: CanvasRenderingContext2D,
  frame: TileFrame,
  { game, maze, showRoutes }: DrawOptions,
) => {
  const { screen, time } = frame;
  ctx.fillStyle = "#0e1424";
  ctx.fillRect(screen.x, screen.y, screen.width, screen.height);

  const cells = maze.cells.filter((cell) => touches(cell, maze.cellSize, screen));
  drawFloor(ctx, maze, cells);

  if (showRoutes) {
    ctx.setLineDash([maze.cellSize * 0.3, maze.cellSize * 0.3]);
    ctx.lineWidth = maze.cellSize * 0.12;
    for (const [index, route] of maze.routes.entries()) {
      ctx.strokeStyle = playerColor(game, index);
      tracePolyline(ctx, maze, route);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  if (maze.goal >= 0) {
    const { x, y } = centerOf(maze, maze.goal);
    ctx.fillStyle = goalColor;
    ctx.globalAlpha = 0.35 + pulse(time) * 0.4;
    ctx.fillRect(x - maze.cellSize / 2, y - maze.cellSize / 2, maze.cellSize, maze.cellSize);
    ctx.globalAlpha = 1;
    drawLabel({ ctx, maze }, maze.goal, { color: "#1b1300", text: "G" });
  }

  if (game) {
    drawPlayers({ ctx, maze }, game, time);
  }
  drawWalls(ctx, maze, cells);
  drawBridges(ctx, maze, cells);

  if (game) {
    drawResult(ctx, screen, game);
  }
};
