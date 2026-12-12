import {
  malletRadius,
  puckRadius,
  type Side,
  type Vec,
} from "#/pages/proto-air-hockey/model/game.ts";
import { screenRect, unionBounds, type PlacedDevice, type Rect } from "#/shared/lib/tiles/index.ts";

export type Axis = "x" | "y";

type Goal = {
  center: Vec;
  from: number;
  line: number;
  outward: -1 | 1;
  to: number;
};

type Segment = { x1: number; x2: number; y1: number; y2: number };

export type Rink = {
  axis: Axis;
  cols: number;
  goals: Record<Side, Goal>;
  home: Record<Side, Vec>;
  inside: Uint8Array;
  mid: number;
  originX: number;
  originY: number;
  owners: Record<string, Side>;
  rows: number;
  sdf: Float32Array;
  serve: Record<Side, Vec>;
  walls: Segment[];
};

const gapClosing = 10;
const padding = gapClosing + 4;
const goalBand = 3;
const maxGoalWidth = 70;
const goalWidthRatio = 0.6;
const wallProbe = 1.5;
const infinity = 1e20;

export const along = (axis: Axis, point: Vec) => (axis === "x" ? point.x : point.y);

export const across = (axis: Axis, point: Vec) => (axis === "x" ? point.y : point.x);

export const fromAxis = (axis: Axis, alongValue: number, acrossValue: number): Vec =>
  axis === "x" ? { x: alongValue, y: acrossValue } : { x: acrossValue, y: alongValue };

type Cells = { cells: Uint8Array; cols: number; rows: number };

type Pass = { count: number; length: number; step: number; stride: number };

const filterPass = (source: Uint8Array, { count, length, step, stride }: Pass, keep: 0 | 1) => {
  const target = new Uint8Array(source.length);
  for (let line = 0; line < count; line += 1) {
    const base = line * stride;
    for (let index = 0; index < length; index += 1) {
      let value = 1 - keep;
      for (let offset = -gapClosing; offset <= gapClosing; offset += 1) {
        const neighbor = index + offset;
        const sample = neighbor >= 0 && neighbor < length ? source[base + neighbor * step] : 0;
        if (sample === keep) {
          value = keep;
          break;
        }
      }
      target[base + index * step] = value;
    }
  }
  return target;
};

const morph = ({ cells, cols, rows }: Cells, keep: 0 | 1): Cells => {
  const horizontal = filterPass(cells, { count: rows, length: cols, step: 1, stride: cols }, keep);
  const result = filterPass(horizontal, { count: cols, length: rows, step: cols, stride: 1 }, keep);
  return { cells: result, cols, rows };
};

const distance1d = (input: Float64Array, length: number) => {
  const output = new Float64Array(length);
  const hull = new Int32Array(length);
  const breaks = new Float64Array(length + 1);
  const valueAt = (index: number) => input[index] ?? infinity;
  const intersect = (q: number, p: number) =>
    (valueAt(q) + q * q - (valueAt(p) + p * p)) / (2 * q - 2 * p);
  let size = 0;
  breaks[0] = -Infinity;
  breaks[1] = Infinity;
  for (let q = 1; q < length; q += 1) {
    let s = intersect(q, hull[size] ?? 0);
    while (s <= (breaks[size] ?? -Infinity)) {
      size -= 1;
      s = intersect(q, hull[size] ?? 0);
    }
    size += 1;
    hull[size] = q;
    breaks[size] = s;
    breaks[size + 1] = Infinity;
  }
  let k = 0;
  for (let q = 0; q < length; q += 1) {
    while ((breaks[k + 1] ?? Infinity) < q) {
      k += 1;
    }
    const p = hull[k] ?? 0;
    output[q] = (q - p) * (q - p) + valueAt(p);
  }
  return output;
};

const squaredDistanceTo = ({ cells: grid, cols, rows }: Cells, target: 0 | 1) => {
  const field = new Float64Array(grid.length);
  for (let index = 0; index < grid.length; index += 1) {
    field[index] = grid[index] === target ? 0 : infinity;
  }
  const column = new Float64Array(rows);
  for (let x = 0; x < cols; x += 1) {
    for (let y = 0; y < rows; y += 1) {
      column[y] = field[y * cols + x] ?? infinity;
    }
    const result = distance1d(column, rows);
    for (let y = 0; y < rows; y += 1) {
      field[y * cols + x] = result[y] ?? infinity;
    }
  }
  const row = new Float64Array(cols);
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      row[x] = field[y * cols + x] ?? infinity;
    }
    const result = distance1d(row, cols);
    for (let x = 0; x < cols; x += 1) {
      field[y * cols + x] = result[x] ?? infinity;
    }
  }
  return field;
};

type Grid = Pick<Rink, "cols" | "inside" | "originX" | "originY" | "rows">;

const isInside = (grid: Grid, point: Vec) => {
  const column = Math.floor(point.x - grid.originX);
  const row = Math.floor(point.y - grid.originY);
  if (column < 0 || row < 0 || column >= grid.cols || row >= grid.rows) {
    return false;
  }
  return grid.inside[row * grid.cols + column] === 1;
};

export const sampleSdf = (rink: Rink, point: Vec) => {
  const gx = Math.min(Math.max(point.x - rink.originX - 0.5, 0), rink.cols - 1.001);
  const gy = Math.min(Math.max(point.y - rink.originY - 0.5, 0), rink.rows - 1.001);
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const fx = gx - x0;
  const fy = gy - y0;
  const at = (x: number, y: number) => rink.sdf[y * rink.cols + x] ?? 0;
  const top = at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx;
  const bottom = at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx;
  return top * (1 - fy) + bottom * fy;
};

export const sdfNormal = (rink: Rink, point: Vec): Vec => {
  const dx =
    sampleSdf(rink, { x: point.x + 1, y: point.y }) -
    sampleSdf(rink, { x: point.x - 1, y: point.y });
  const dy =
    sampleSdf(rink, { x: point.x, y: point.y + 1 }) -
    sampleSdf(rink, { x: point.x, y: point.y - 1 });
  const length = Math.hypot(dx, dy) || 1;
  return { x: dx / length, y: dy / length };
};

const cellCenter = (grid: Grid, index: number): Vec => ({
  x: grid.originX + (index % grid.cols) + 0.5,
  y: grid.originY + Math.floor(index / grid.cols) + 0.5,
});

const nearestCell = (
  { grid, sdf }: { grid: Grid; sdf: Float32Array },
  target: Vec,
  accept: (point: Vec, clearance: number) => boolean,
) => {
  let best = target;
  let bestDistance = Infinity;
  for (let index = 0; index < sdf.length; index += 1) {
    const point = cellCenter(grid, index);
    const distance = Math.hypot(point.x - target.x, point.y - target.y);
    if (distance < bestDistance && accept(point, sdf[index] ?? 0)) {
      best = point;
      bestDistance = distance;
    }
  }
  return best;
};

const findGoal = (grid: Grid, axis: Axis, outward: -1 | 1): Goal => {
  const alongCount = axis === "x" ? grid.cols : grid.rows;
  const acrossCount = axis === "x" ? grid.rows : grid.cols;
  const cell = (alongIndex: number, acrossIndex: number) =>
    axis === "x"
      ? grid.inside[acrossIndex * grid.cols + alongIndex]
      : grid.inside[alongIndex * grid.cols + acrossIndex];
  const order = outward === -1 ? 1 : -1;
  let edge = outward === -1 ? 0 : alongCount - 1;
  while (edge >= 0 && edge < alongCount) {
    let found = false;
    for (let acrossIndex = 0; acrossIndex < acrossCount; acrossIndex += 1) {
      if (cell(edge, acrossIndex) === 1) {
        found = true;
        break;
      }
    }
    if (found) {
      break;
    }
    edge += order;
  }
  const band = edge + order * goalBand;
  let bestStart = 0;
  let bestLength = 0;
  let runStart = -1;
  for (let acrossIndex = 0; acrossIndex <= acrossCount; acrossIndex += 1) {
    const inside = acrossIndex < acrossCount && cell(band, acrossIndex) === 1;
    if (inside && runStart < 0) {
      runStart = acrossIndex;
    }
    if (!inside && runStart >= 0) {
      if (acrossIndex - runStart > bestLength) {
        bestStart = runStart;
        bestLength = acrossIndex - runStart;
      }
      runStart = -1;
    }
  }
  const alongOrigin = axis === "x" ? grid.originX : grid.originY;
  const acrossOrigin = axis === "x" ? grid.originY : grid.originX;
  const line = alongOrigin + (outward === -1 ? edge : edge + 1);
  const middle = acrossOrigin + bestStart + bestLength / 2;
  const half = Math.min(maxGoalWidth, bestLength * goalWidthRatio) / 2;
  return {
    center: fromAxis(axis, line, middle),
    from: middle - half,
    line,
    outward,
    to: middle + half,
  };
};

const edgeWalls = (grid: Grid, screen: Rect): Segment[] => {
  const right = screen.x + screen.width;
  const bottom = screen.y + screen.height;
  const edges = [
    {
      end: { x: right, y: screen.y },
      normal: { x: 0, y: -1 },
      start: { x: screen.x, y: screen.y },
    },
    { end: { x: right, y: bottom }, normal: { x: 1, y: 0 }, start: { x: right, y: screen.y } },
    { end: { x: screen.x, y: bottom }, normal: { x: 0, y: 1 }, start: { x: right, y: bottom } },
    {
      end: { x: screen.x, y: screen.y },
      normal: { x: -1, y: 0 },
      start: { x: screen.x, y: bottom },
    },
  ];
  const segments: Segment[] = [];
  for (const { end, normal, start } of edges) {
    const length = Math.hypot(end.x - start.x, end.y - start.y);
    const steps = Math.max(1, Math.ceil(length));
    let open: Vec | null = null;
    for (let step = 0; step <= steps; step += 1) {
      const ratio = step / steps;
      const point = {
        x: start.x + (end.x - start.x) * ratio,
        y: start.y + (end.y - start.y) * ratio,
      };
      const blocked = !isInside(grid, {
        x: point.x + normal.x * wallProbe,
        y: point.y + normal.y * wallProbe,
      });
      if (blocked && !open) {
        open = point;
      }
      if (open && (!blocked || step === steps)) {
        segments.push({ x1: open.x, x2: point.x, y1: open.y, y2: point.y });
        open = null;
      }
    }
  }
  return segments;
};

export const buildRink = (devices: PlacedDevice[]): Rink | null => {
  if (devices.length === 0) {
    return null;
  }
  const screens = devices.map((device) => screenRect(device));
  const bounds = unionBounds(screens);
  const originX = Math.floor(bounds.x) - padding;
  const originY = Math.floor(bounds.y) - padding;
  const cols = Math.ceil(bounds.x + bounds.width - originX) + padding;
  const rows = Math.ceil(bounds.y + bounds.height - originY) + padding;
  const raw = new Uint8Array(cols * rows);
  for (const screen of screens) {
    const left = Math.round(screen.x - originX);
    const top = Math.round(screen.y - originY);
    const right = Math.round(screen.x + screen.width - originX);
    const bottom = Math.round(screen.y + screen.height - originY);
    for (let y = top; y < bottom; y += 1) {
      raw.fill(1, y * cols + left, y * cols + right);
    }
  }
  const closed = morph(morph({ cells: raw, cols, rows }, 1), 0);
  const inside = closed.cells;
  const grid: Grid = { cols, inside, originX, originY, rows };

  const toOutside = squaredDistanceTo(closed, 0);
  const toInside = squaredDistanceTo(closed, 1);
  const sdf = new Float32Array(inside.length);
  for (let index = 0; index < inside.length; index += 1) {
    sdf[index] =
      inside[index] === 1
        ? Math.sqrt(toOutside[index] ?? 0) - 0.5
        : 0.5 - Math.sqrt(toInside[index] ?? 0);
  }

  const axis: Axis = bounds.width >= bounds.height ? "x" : "y";
  const goals = { blue: findGoal(grid, axis, -1), red: findGoal(grid, axis, 1) };
  const mid = (goals.blue.line + goals.red.line) / 2;
  const sideOf = (point: Vec): Side => (along(axis, point) < mid ? "blue" : "red");

  const owners: Record<string, Side> = {};
  for (const device of devices) {
    const screen = screenRect(device);
    owners[device.id] = sideOf({ x: screen.x + screen.width / 2, y: screen.y + screen.height / 2 });
  }

  const center = {
    x: (goals.blue.center.x + goals.red.center.x) / 2,
    y: (goals.blue.center.y + goals.red.center.y) / 2,
  };
  const towards = (side: Side, distance: number) => {
    const goal = goals[side].center;
    const length = Math.hypot(goal.x - center.x, goal.y - center.y) || 1;
    return {
      x: center.x + ((goal.x - center.x) / length) * distance,
      y: center.y + ((goal.y - center.y) / length) * distance,
    };
  };
  const inward = (side: Side, distance: number) => {
    const goal = goals[side];
    return fromAxis(axis, goal.line - goal.outward * distance, across(axis, goal.center));
  };
  const field = { grid, sdf };
  const fits = (side: Side, radius: number) => (point: Vec, clearance: number) =>
    clearance >= radius && sideOf(point) === side;
  const serveClearance = puckRadius + 4;
  const homeClearance = malletRadius + 2;

  return {
    axis,
    cols,
    goals,
    home: {
      blue: nearestCell(field, inward("blue", 40), fits("blue", homeClearance)),
      red: nearestCell(field, inward("red", 40), fits("red", homeClearance)),
    },
    inside,
    mid,
    originX,
    originY,
    owners,
    rows,
    sdf,
    serve: {
      blue: nearestCell(field, towards("blue", 30), fits("blue", serveClearance)),
      red: nearestCell(field, towards("red", 30), fits("red", serveClearance)),
    },
    walls: screens.flatMap((screen) => edgeWalls(grid, screen)),
  };
};
