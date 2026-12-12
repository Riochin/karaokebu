import { fromAxis, type Rink } from "#/pages/proto-air-hockey/lib/rink.ts";
import {
  goalPause,
  malletRadius,
  puckRadius,
  sides,
  type GameState,
  type Side,
  type Vec,
} from "#/pages/proto-air-hockey/model/game.ts";

import type { Match } from "#/pages/proto-air-hockey/lib/physics.ts";
import type { TileFrame } from "#/shared/lib/tiles/index.ts";

const palette: Record<Side, { ink: string; soft: string; surface: string }> = {
  blue: { ink: "#1d4ed8", soft: "rgb(29 78 216 / 25%)", surface: "#e6eefc" },
  red: { ink: "#dc2626", soft: "rgb(220 38 38 / 25%)", surface: "#fdeaea" },
};

const creaseRadius = 36;
const trailSteps = 5;
const trailLag = 7;

const drawMarkings = (ctx: CanvasRenderingContext2D, frame: TileFrame, rink: Rink) => {
  const { bounds } = frame;
  const span =
    rink.axis === "x"
      ? [bounds.y - 10, bounds.y + bounds.height + 10]
      : [bounds.x - 10, bounds.x + bounds.width + 10];
  const start = fromAxis(rink.axis, rink.mid, span[0] ?? 0);
  const end = fromAxis(rink.axis, rink.mid, span[1] ?? 0);
  ctx.strokeStyle = "rgb(148 27 27 / 55%)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.lineTo(end.x, end.y);
  ctx.stroke();
  ctx.setLineDash([]);

  for (const side of sides) {
    const goal = rink.goals[side];
    ctx.strokeStyle = palette[side].soft;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(goal.center.x, goal.center.y, creaseRadius, 0, Math.PI * 2);
    ctx.stroke();
  }
};

const drawWalls = (ctx: CanvasRenderingContext2D, rink: Rink) => {
  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = 4;
  ctx.lineCap = "square";
  ctx.beginPath();
  for (const wall of rink.walls) {
    ctx.moveTo(wall.x1, wall.y1);
    ctx.lineTo(wall.x2, wall.y2);
  }
  ctx.stroke();

  for (const side of sides) {
    const goal = rink.goals[side];
    const from = fromAxis(rink.axis, goal.line, goal.from);
    const to = fromAxis(rink.axis, goal.line, goal.to);
    ctx.strokeStyle = palette[side].ink;
    ctx.lineWidth = 8;
    ctx.lineCap = "butt";
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  }
};

const drawMallet = (ctx: CanvasRenderingContext2D, side: Side, { x, y }: Vec) => {
  ctx.fillStyle = palette[side].ink;
  ctx.beginPath();
  ctx.arc(x, y, malletRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgb(255 255 255 / 35%)";
  ctx.beginPath();
  ctx.arc(x, y, malletRadius * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = palette[side].ink;
  ctx.beginPath();
  ctx.arc(x, y, malletRadius * 0.35, 0, Math.PI * 2);
  ctx.fill();
};

const drawPuck = (ctx: CanvasRenderingContext2D, state: GameState) => {
  const { puck } = state;
  for (let step = trailSteps; step > 0; step -= 1) {
    const lag = step * trailLag;
    ctx.fillStyle = `rgb(15 23 42 / ${(0.12 * (trailSteps - step + 1)) / trailSteps})`;
    ctx.beginPath();
    ctx.arc(puck.x - puck.vx * lag, puck.y - puck.vy * lag, puckRadius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.arc(puck.x, puck.y, puckRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#facc15";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(puck.x, puck.y, puckRadius * 0.65, 0, Math.PI * 2);
  ctx.stroke();
};

const drawScore = (ctx: CanvasRenderingContext2D, frame: TileFrame, state: GameState) => {
  const { screen } = frame;
  const size = Math.min(screen.width, screen.height) * 0.14;
  ctx.font = `700 ${size}px system-ui, sans-serif`;
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  const x = screen.x + size * 0.6;
  const y = screen.y + size * 0.5;
  ctx.fillStyle = palette.blue.ink;
  ctx.fillText(String(state.score.blue), x, y);
  const blueWidth = ctx.measureText(`${state.score.blue} `).width;
  ctx.fillStyle = "#475569";
  ctx.fillText(":", x + blueWidth, y);
  const colonWidth = ctx.measureText(": ").width;
  ctx.fillStyle = palette.red.ink;
  ctx.fillText(String(state.score.red), x + blueWidth + colonWidth, y);
};

const drawGoalFlash = (ctx: CanvasRenderingContext2D, frame: TileFrame, state: GameState) => {
  if (state.phase !== "scored" || !state.lastScorer) {
    return;
  }
  const progress = Math.min(1, Math.max(0, (frame.time - state.phaseAt) / goalPause));
  const { screen } = frame;
  const fade = 1 - progress;
  ctx.globalAlpha = 0.55 * fade;
  ctx.fillStyle = palette[state.lastScorer].ink;
  ctx.fillRect(screen.x, screen.y, screen.width, screen.height);
  ctx.globalAlpha = Math.min(1, fade * 1.6);
  ctx.fillStyle = "#fff";
  ctx.font = `700 ${Math.min(screen.width, screen.height) * 0.3}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("GOAL", screen.x + screen.width / 2, screen.y + screen.height / 2);
  ctx.globalAlpha = 1;
};

export const drawRink = (ctx: CanvasRenderingContext2D, frame: TileFrame, match: Match | null) => {
  const { device, screen } = frame;
  const owner = match?.rink.owners[device.id];
  ctx.fillStyle = owner ? palette[owner].surface : "#f1f5f9";
  ctx.fillRect(screen.x, screen.y, screen.width, screen.height);
  if (!match) {
    return;
  }
  const { rink, state } = match;
  drawMarkings(ctx, frame, rink);
  drawWalls(ctx, rink);
  for (const side of sides) {
    drawMallet(ctx, side, state.mallets[side]);
  }
  if (state.phase === "playing") {
    drawPuck(ctx, state);
  }
  drawScore(ctx, frame, state);
  drawGoalFlash(ctx, frame, state);
};
