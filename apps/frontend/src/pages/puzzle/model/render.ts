import {
  EDGES,
  fitImage,
  neighborsOf,
  unionBounds,
  viewRect,
  worldEdge,
  type Edge,
  type Link,
  type PinchOutcome,
  type Placement,
  type Rect,
  type TileSpec,
} from "tiling-puzzle";

export type Screen = {
  cssWidth: number;
  cssHeight: number;
  visibleHeight: number;
  dpr: number;
  angle: number;
  mmPerPx: number;
};

export type EdgeInsets = Record<Edge, number>;

export type Scene = {
  self: Placement;
  placements: readonly Placement[];
  links: readonly Link[];
  specs: ReadonlyMap<string, TileSpec>;
  image: HTMLImageElement | null;
  sinceSolvedMs: number | null;
  blockedMm: EdgeInsets;
  pinch: { edge: Edge; outcome: PinchOutcome; sinceMs: number } | null;
  reducedMotion: boolean;
};

const EFFECT = { confetti: 160, durationMs: 5000, zoomMs: 1400 } as const;

const PINCH_EFFECT = { blinks: 3, durationMs: 800, iconPx: 44 } as const;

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

export const physicalInsets = (insets: EdgeInsets, angle: number): EdgeInsets => {
  const physical: EdgeInsets = { bottom: 0, left: 0, right: 0, top: 0 };
  for (const edge of EDGES) {
    physical[worldEdge(edge, angle)] = insets[edge];
  }
  return physical;
};

const drawBlockedEdges = (
  ctx: CanvasRenderingContext2D,
  { cssWidth, cssHeight, visibleHeight, mmPerPx }: Screen,
  blockedMm: EdgeInsets,
) => {
  const top = blockedMm.top / mmPerPx;
  const right = blockedMm.right / mmPerPx;
  const bottom = blockedMm.bottom / mmPerPx;
  const left = blockedMm.left / mmPerPx;
  const bottomTop = Math.min(cssHeight - bottom, visibleHeight);
  const bands = [
    { height: top, width: cssWidth, x: 0, y: 0 },
    { height: visibleHeight, width: right, x: cssWidth - right, y: 0 },
    { height: visibleHeight - bottomTop, width: cssWidth, x: 0, y: bottomTop },
    { height: visibleHeight, width: left, x: 0, y: 0 },
  ].filter((band) => band.width > 0 && band.height > 0);
  ctx.lineCap = "round";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#fff";
  for (const band of bands) {
    ctx.fillStyle = "rgb(220 38 38 / 0.6)";
    ctx.fillRect(band.x, band.y, band.width, band.height);
    const horizontal = band.width >= band.height;
    const thickness = horizontal ? band.height : band.width;
    const length = horizontal ? band.width : band.height;
    const half = thickness * 0.25;
    const count = Math.max(1, Math.floor(length / (thickness * 2)));
    for (let i = 0; i < count; i++) {
      const along = ((i + 0.5) * length) / count;
      const cx = horizontal ? band.x + along : band.x + thickness / 2;
      const cy = horizontal ? band.y + thickness / 2 : band.y + along;
      ctx.beginPath();
      ctx.moveTo(cx - half, cy - half);
      ctx.lineTo(cx + half, cy + half);
      ctx.moveTo(cx + half, cy - half);
      ctx.lineTo(cx - half, cy + half);
      ctx.stroke();
    }
  }
};

const LINK_BAND_MM = 6;

const drawLinkedEdges = (ctx: CanvasRenderingContext2D, scene: Scene) => {
  const spec = scene.specs.get(scene.self.id);
  if (!spec) {
    return;
  }
  const view = viewRect(scene.self, spec);
  const linked = new Set(
    scene.links.flatMap(({ a, b }) => (a === scene.self.id ? [b] : b === scene.self.id ? [a] : [])),
  );
  ctx.fillStyle = "rgb(34 197 94 / 0.7)";
  for (const { id, edge, from, to } of neighborsOf(scene.self.id, scene.placements, scene.specs)) {
    if (linked.has(id)) {
      const vertical = edge === "left" || edge === "right";
      const start = Math.max(from, vertical ? view.y : view.x);
      const end = Math.min(to, vertical ? view.y + view.height : view.x + view.width);
      const band = {
        bottom: {
          height: LINK_BAND_MM,
          width: end - start,
          x: start,
          y: view.y + view.height - LINK_BAND_MM,
        },
        left: { height: end - start, width: LINK_BAND_MM, x: view.x, y: start },
        right: {
          height: end - start,
          width: LINK_BAND_MM,
          x: view.x + view.width - LINK_BAND_MM,
          y: start,
        },
        top: { height: LINK_BAND_MM, width: end - start, x: start, y: view.y },
      }[edge];
      if (end > start) {
        ctx.fillRect(band.x, band.y, band.width, band.height);
      }
    }
  }
};

const ease = (t: number) => 1 - (1 - Math.min(Math.max(t, 0), 1)) ** 3;

const drawPinchWave = (ctx: CanvasRenderingContext2D, scene: Scene, t: number) => {
  const spec = scene.specs.get(scene.self.id);
  if (!spec || !scene.pinch) {
    return;
  }
  const linked = scene.pinch.outcome === "linked";
  const view = viewRect(scene.self, spec);
  const edge = worldEdge(scene.pinch.edge, scene.self.rotation);
  const depth = edge === "left" || edge === "right" ? view.width : view.height;
  const reach = depth * (linked && !scene.reducedMotion ? 0.15 + 0.7 * ease(t) : 0.4);
  const blink =
    linked || scene.reducedMotion ? 1 : 0.5 + 0.5 * Math.cos(t * PINCH_EFFECT.blinks * 2 * Math.PI);
  const right = view.x + view.width;
  const bottom = view.y + view.height;
  const { band, from, to } = {
    bottom: {
      band: { height: reach, width: view.width, x: view.x, y: bottom - reach },
      from: { x: view.x, y: bottom },
      to: { x: view.x, y: bottom - reach },
    },
    left: {
      band: { height: view.height, width: reach, x: view.x, y: view.y },
      from: { x: view.x, y: view.y },
      to: { x: view.x + reach, y: view.y },
    },
    right: {
      band: { height: view.height, width: reach, x: right - reach, y: view.y },
      from: { x: right, y: view.y },
      to: { x: right - reach, y: view.y },
    },
    top: {
      band: { height: reach, width: view.width, x: view.x, y: view.y },
      from: { x: view.x, y: view.y },
      to: { x: view.x, y: view.y + reach },
    },
  }[edge];
  const color = linked ? "34 197 94" : "239 68 68";
  const gradient = ctx.createLinearGradient(from.x, from.y, to.x, to.y);
  gradient.addColorStop(0, `rgb(${color} / ${0.85 * (1 - t) * blink})`);
  gradient.addColorStop(1, `rgb(${color} / 0)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(band.x, band.y, band.width, band.height);
};

const drawPinchIcon = (
  ctx: CanvasRenderingContext2D,
  { cssWidth, visibleHeight }: Screen,
  { t, linked, reducedMotion }: { t: number; linked: boolean; reducedMotion: boolean },
) => {
  const scale = reducedMotion ? 1 : ease(t * 4);
  const r = PINCH_EFFECT.iconPx * scale;
  const fade = Math.min(1, (1 - t) * 3);
  ctx.save();
  ctx.translate(cssWidth / 2, visibleHeight / 2);
  ctx.globalAlpha = fade;
  ctx.fillStyle = linked ? "rgb(22 163 74)" : "rgb(220 38 38)";
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = r * 0.18;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  if (linked) {
    ctx.moveTo(-r * 0.45, 0);
    ctx.lineTo(-r * 0.1, r * 0.35);
    ctx.lineTo(r * 0.5, -r * 0.35);
  } else {
    ctx.moveTo(-r * 0.35, -r * 0.35);
    ctx.lineTo(r * 0.35, r * 0.35);
    ctx.moveTo(r * 0.35, -r * 0.35);
    ctx.lineTo(-r * 0.35, r * 0.35);
  }
  ctx.stroke();
  ctx.restore();
};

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
  if (scene.sinceSolvedMs === null) {
    drawLinkedEdges(ctx, scene);
  }
  const pinchT = scene.pinch ? scene.pinch.sinceMs / PINCH_EFFECT.durationMs : -1;
  const showPinch =
    pinchT >= 0 && pinchT < 1 && (scene.sinceSolvedMs === null || scene.sinceSolvedMs < 0);
  if (showPinch) {
    drawPinchWave(ctx, scene, pinchT);
  }
  if (
    scene.sinceSolvedMs !== null &&
    scene.sinceSolvedMs >= 0 &&
    scene.sinceSolvedMs < EFFECT.durationMs
  ) {
    drawConfetti(ctx, bounds, scene.sinceSolvedMs);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawBlockedEdges(ctx, screen, scene.blockedMm);
  if (showPinch) {
    drawPinchIcon(ctx, screen, {
      linked: scene.pinch?.outcome === "linked",
      reducedMotion: scene.reducedMotion,
      t: pinchT,
    });
  }
};
