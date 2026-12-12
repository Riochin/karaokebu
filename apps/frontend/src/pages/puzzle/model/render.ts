import {
  fitImage,
  unionBounds,
  viewRect,
  type Placement,
  type Rect,
  type TileSpec,
} from "tiling-puzzle";

export type Screen = {
  cssWidth: number;
  cssHeight: number;
  dpr: number;
  angle: number;
  mmPerPx: number;
};

export type Scene = {
  self: Placement;
  placements: readonly Placement[];
  specs: ReadonlyMap<string, TileSpec>;
  image: HTMLImageElement | null;
  sinceSolvedMs: number | null;
};

const EFFECT = { confetti: 160, durationMs: 5000, zoomMs: 1400 } as const;

const radians = (degrees: number) => (degrees * Math.PI) / 180;

export const physicalViewSize = ({ cssWidth, cssHeight, angle }: Screen) =>
  angle % 180 === 0
    ? { height: cssHeight, width: cssWidth }
    : { height: cssWidth, width: cssHeight };

export const cssToPhysicalMm = (screen: Screen, x: number, y: number) => {
  const size = physicalViewSize(screen);
  const dx = x - screen.cssWidth / 2;
  const dy = y - screen.cssHeight / 2;
  const r = radians(screen.angle);
  return {
    x: (dx * Math.cos(r) - dy * Math.sin(r) + size.width / 2) * screen.mmPerPx,
    y: (dx * Math.sin(r) + dy * Math.cos(r) + size.height / 2) * screen.mmPerPx,
  };
};

const ease = (t: number) => 1 - (1 - Math.min(Math.max(t, 0), 1)) ** 3;

const lerpRect = (a: Rect, b: Rect, t: number): Rect => ({
  height: a.height + (b.height - a.height) * t,
  width: a.width + (b.width - a.width) * t,
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});

const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43_758.5453;
  return s - Math.floor(s);
};

const drawConfetti = (ctx: CanvasRenderingContext2D, bounds: Rect, ms: number) => {
  const seconds = ms / 1000;
  for (let i = 0; i < EFFECT.confetti; i++) {
    const delay = hash(i) * 1.6;
    const t = seconds - delay;
    if (t > 0) {
      const size = 4 + hash(i + 0.3) * 5;
      const fall = 60 + hash(i + 0.5) * 90;
      const sway = Math.sin(t * (2 + hash(i + 0.7) * 3) + i) * 12;
      const x = bounds.x + hash(i + 0.1) * bounds.width + sway;
      const y = bounds.y - 20 + fall * t + 20 * t * t;
      if (y < bounds.y + bounds.height + 20) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(t * (3 + hash(i + 0.9) * 6));
        ctx.fillStyle = `hsl(${Math.floor(hash(i + 0.2) * 360)} 90% 60%)`;
        ctx.fillRect(-size / 2, -size / 4, size, size / 2);
        ctx.restore();
      }
    }
  }
};

export const drawScene = (ctx: CanvasRenderingContext2D, screen: Screen, scene: Scene) => {
  const { cssWidth, cssHeight, dpr, angle, mmPerPx } = screen;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, cssWidth, cssHeight);
  ctx.translate(cssWidth / 2, cssHeight / 2);
  ctx.rotate(radians(-angle));
  ctx.scale(1 / mmPerPx, 1 / mmPerPx);
  ctx.rotate(radians(-scene.self.rotation));
  ctx.translate(-scene.self.x, -scene.self.y);
  const bounds = unionBounds(
    scene.placements.flatMap((p) => {
      const spec = scene.specs.get(p.id);
      return spec ? [viewRect(p, spec)] : [];
    }),
  );
  if (scene.image) {
    const cover = fitImage(bounds, scene.image, "cover");
    const rect =
      scene.sinceSolvedMs === null
        ? cover
        : lerpRect(
            cover,
            fitImage(bounds, scene.image, "contain"),
            ease(scene.sinceSolvedMs / EFFECT.zoomMs),
          );
    ctx.drawImage(scene.image, rect.x, rect.y, rect.width, rect.height);
  }
  if (
    scene.sinceSolvedMs !== null &&
    scene.sinceSolvedMs >= 0 &&
    scene.sinceSolvedMs < EFFECT.durationMs
  ) {
    drawConfetti(ctx, bounds, scene.sinceSolvedMs);
  }
};
