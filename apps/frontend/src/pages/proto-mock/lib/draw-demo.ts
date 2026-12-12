import type { TileFrame } from "#/shared/lib/tiles/index.ts";

export type Stroke = {
  id: string;
  points: { x: number; y: number }[];
};

const gridStep = 10;
const ballRadius = 15;

const bounce = (value: number, span: number) => {
  if (span <= 0) {
    return 0;
  }
  const period = span * 2;
  const phase = ((value % period) + period) % period;
  return phase <= span ? phase : period - phase;
};

const drawGrid = (ctx: CanvasRenderingContext2D, frame: TileFrame) => {
  const { screen } = frame;
  ctx.strokeStyle = "rgb(255 255 255 / 25%)";
  ctx.lineWidth = 0.3;
  ctx.beginPath();
  for (
    let x = Math.ceil(screen.x / gridStep) * gridStep;
    x <= screen.x + screen.width;
    x += gridStep
  ) {
    ctx.moveTo(x, screen.y);
    ctx.lineTo(x, screen.y + screen.height);
  }
  for (
    let y = Math.ceil(screen.y / gridStep) * gridStep;
    y <= screen.y + screen.height;
    y += gridStep
  ) {
    ctx.moveTo(screen.x, y);
    ctx.lineTo(screen.x + screen.width, y);
  }
  ctx.stroke();
};

const drawStrokes = (ctx: CanvasRenderingContext2D, strokes: Stroke[]) => {
  ctx.strokeStyle = "#ffeb3b";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const stroke of strokes) {
    ctx.beginPath();
    for (const [index, point] of stroke.points.entries()) {
      if (index === 0) {
        ctx.moveTo(point.x, point.y);
      }
      ctx.lineTo(point.x, point.y);
    }
    ctx.stroke();
  }
};

export const drawDemo = (ctx: CanvasRenderingContext2D, frame: TileFrame, strokes: Stroke[]) => {
  const { bounds, device, screen, time } = frame;
  const hue = (time / 50) % 360;
  const gradient = ctx.createLinearGradient(
    bounds.x,
    bounds.y,
    bounds.x + bounds.width,
    bounds.y + bounds.height,
  );
  gradient.addColorStop(0, `hsl(${hue} 80% 55%)`);
  gradient.addColorStop(1, `hsl(${(hue + 120) % 360} 80% 45%)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(screen.x, screen.y, screen.width, screen.height);

  drawGrid(ctx, frame);

  const ballX = bounds.x + ballRadius + bounce(time * 0.08, bounds.width - ballRadius * 2);
  const ballY = bounds.y + ballRadius + bounce(time * 0.05, bounds.height - ballRadius * 2);
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(ballX, ballY, ballRadius, 0, Math.PI * 2);
  ctx.fill();

  drawStrokes(ctx, strokes);

  ctx.fillStyle = "rgb(0 0 0 / 55%)";
  ctx.font = "6px system-ui, sans-serif";
  ctx.fillText(device.id, screen.x + 4, screen.y + 9);
};
