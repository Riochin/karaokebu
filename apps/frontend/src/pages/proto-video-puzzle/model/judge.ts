import { screenRect, type PlacedDevice, type Rect } from "#/shared/lib/tiles/index.ts";

const EDGES = ["top", "right", "bottom", "left"] as const;
type ScreenEdge = (typeof EDGES)[number];

export type LocalPoint = {
  x: number;
  y: number;
};

export type StrokeSegment = {
  deviceId: string;
  endedAt: number;
  enterEdge: ScreenEdge;
  enterOffsetMm: number;
  exitEdge: ScreenEdge;
  exitOffsetMm: number;
  points: LocalPoint[];
  startedAt: number;
};

type BorderCrossing = {
  crossedAt: number;
  fromDeviceId: string;
  fromEdge: ScreenEdge;
  fromOffsetMm: number;
  gapMs: number;
  toDeviceId: string;
  toEdge: ScreenEdge;
  toOffsetMm: number;
};

type CrossingReason = "ok" | "not-adjacent" | "wrong-edge" | "offset-mismatch";

type CrossingJudgement = {
  crossing: BorderCrossing;
  offsetErrorMm: number;
  ok: boolean;
  reason: CrossingReason;
};

export type StrokeJudgement = {
  crossings: CrossingJudgement[];
  missingDeviceIds: string[];
  passed: boolean;
  visitedDeviceIds: string[];
};

export const JUDGE_TOLERANCE = {
  maxBezelGapMm: 28,
  maxCrossGapMs: 900,
  minSharedOverlapMm: 10,
  positionToleranceMm: 32,
} as const;

const oppositeEdge: Record<ScreenEdge, ScreenEdge> = {
  bottom: "top",
  left: "right",
  right: "left",
  top: "bottom",
};

export const toHardwareLocal = (
  point: LocalPoint,
  {
    currentScreen,
    rotatedRelative,
    targetScreen,
  }: { currentScreen: Rect; rotatedRelative: boolean; targetScreen: Rect },
): LocalPoint => {
  const px = point.x - currentScreen.x;
  const py = point.y - currentScreen.y;
  if (!rotatedRelative) {
    return { x: px, y: py };
  }
  const dx = px - currentScreen.width / 2;
  const dy = py - currentScreen.height / 2;
  return {
    x: dy + targetScreen.width / 2,
    y: -dx + targetScreen.height / 2,
  };
};

export const nearestEdge = (
  point: LocalPoint,
  size: { height: number; width: number },
): { edge: ScreenEdge; offsetMm: number } => {
  const candidates: [
    { distance: number; edge: ScreenEdge; offsetMm: number },
    ...{ distance: number; edge: ScreenEdge; offsetMm: number }[],
  ] = [
    { distance: Math.abs(point.y), edge: "top", offsetMm: point.x },
    { distance: Math.abs(size.width - point.x), edge: "right", offsetMm: point.y },
    { distance: Math.abs(size.height - point.y), edge: "bottom", offsetMm: point.x },
    { distance: Math.abs(point.x), edge: "left", offsetMm: point.y },
  ];
  let [best] = candidates;
  for (const candidate of candidates) {
    if (candidate.distance < best.distance) {
      best = candidate;
    }
  }
  return { edge: best.edge, offsetMm: best.offsetMm };
};

const extractCrossings = (segments: readonly StrokeSegment[]): BorderCrossing[] => {
  const crossings: BorderCrossing[] = [];
  for (let i = 0; i < segments.length - 1; i += 1) {
    const current = segments.at(i);
    const next = segments.at(i + 1);
    if (current && next && current.deviceId !== next.deviceId) {
      const gapMs = Math.max(0, next.startedAt - current.endedAt);
      if (gapMs <= JUDGE_TOLERANCE.maxCrossGapMs) {
        crossings.push({
          crossedAt: next.startedAt,
          fromDeviceId: current.deviceId,
          fromEdge: current.exitEdge,
          fromOffsetMm: current.exitOffsetMm,
          gapMs,
          toDeviceId: next.deviceId,
          toEdge: next.enterEdge,
          toOffsetMm: next.enterOffsetMm,
        });
      }
    }
  }
  return crossings;
};

const evaluatePairOnEdge = (
  rectA: Rect,
  rectB: Rect,
  {
    fromEdge,
    fromOffsetMm,
    toOffsetMm,
  }: { fromEdge: ScreenEdge; fromOffsetMm: number; toOffsetMm: number },
): { adjacent: boolean; offsetErrorMm: number } => {
  if (fromEdge === "right" || fromEdge === "left") {
    const gapMm =
      fromEdge === "right"
        ? Math.abs(rectB.x - (rectA.x + rectA.width))
        : Math.abs(rectA.x - (rectB.x + rectB.width));
    const overlapMm =
      Math.min(rectA.y + rectA.height, rectB.y + rectB.height) - Math.max(rectA.y, rectB.y);
    const offsetErrorMm = Math.abs(rectA.y + fromOffsetMm - (rectB.y + toOffsetMm));
    return {
      adjacent:
        gapMm <= JUDGE_TOLERANCE.maxBezelGapMm && overlapMm >= JUDGE_TOLERANCE.minSharedOverlapMm,
      offsetErrorMm,
    };
  }
  const gapMm =
    fromEdge === "bottom"
      ? Math.abs(rectB.y - (rectA.y + rectA.height))
      : Math.abs(rectA.y - (rectB.y + rectB.height));
  const overlapMm =
    Math.min(rectA.x + rectA.width, rectB.x + rectB.width) - Math.max(rectA.x, rectB.x);
  const offsetErrorMm = Math.abs(rectA.x + fromOffsetMm - (rectB.x + toOffsetMm));
  return {
    adjacent:
      gapMm <= JUDGE_TOLERANCE.maxBezelGapMm && overlapMm >= JUDGE_TOLERANCE.minSharedOverlapMm,
    offsetErrorMm,
  };
};

const judgeCrossing = (
  crossing: BorderCrossing,
  targetScreens: ReadonlyMap<string, Rect>,
): CrossingJudgement => {
  const rectA = targetScreens.get(crossing.fromDeviceId);
  const rectB = targetScreens.get(crossing.toDeviceId);
  if (!rectA || !rectB) {
    return { crossing, offsetErrorMm: 0, ok: false, reason: "not-adjacent" };
  }
  if (oppositeEdge[crossing.fromEdge] !== crossing.toEdge) {
    return { crossing, offsetErrorMm: 0, ok: false, reason: "wrong-edge" };
  }
  const result = evaluatePairOnEdge(rectA, rectB, {
    fromEdge: crossing.fromEdge,
    fromOffsetMm: crossing.fromOffsetMm,
    toOffsetMm: crossing.toOffsetMm,
  });
  if (!result.adjacent) {
    return { crossing, offsetErrorMm: result.offsetErrorMm, ok: false, reason: "not-adjacent" };
  }
  if (result.offsetErrorMm > JUDGE_TOLERANCE.positionToleranceMm) {
    return {
      crossing,
      offsetErrorMm: result.offsetErrorMm,
      ok: false,
      reason: "offset-mismatch",
    };
  }
  return { crossing, offsetErrorMm: result.offsetErrorMm, ok: true, reason: "ok" };
};

export const judgeStroke = (
  targets: readonly PlacedDevice[],
  segments: readonly StrokeSegment[],
): StrokeJudgement => {
  const targetScreens = new Map<string, Rect>();
  for (const target of targets) {
    targetScreens.set(target.id, screenRect(target));
  }
  const visitedSet = new Set(segments.map((segment) => segment.deviceId));
  const visitedDeviceIds = [...visitedSet];
  const missingDeviceIds = targets.map((target) => target.id).filter((id) => !visitedSet.has(id));
  const crossings = extractCrossings(segments).map((crossing) =>
    judgeCrossing(crossing, targetScreens),
  );
  const connected = crossings.length >= Math.max(0, targets.length - 1);
  const passed =
    targets.length > 0 &&
    missingDeviceIds.length === 0 &&
    connected &&
    crossings.every((item) => item.ok);
  return { crossings, missingDeviceIds, passed, visitedDeviceIds };
};

export const summarizeJudgement = (judgement: StrokeJudgement, totalDevices: number): string => {
  if (judgement.passed) {
    return `正解！ 全 ${totalDevices} 台の配置と境目 (${judgement.crossings.length} か所) が一致しました`;
  }
  const failed = judgement.crossings.find((item) => !item.ok);
  if (failed) {
    const pair = `${failed.crossing.fromDeviceId} → ${failed.crossing.toDeviceId}`;
    if (failed.reason === "wrong-edge") {
      return `惜しい！ ${pair} の向き (回転) が合っていないようです`;
    }
    if (failed.reason === "offset-mismatch") {
      return `惜しい！ ${pair} の境目が約 ${Math.round(failed.offsetErrorMm)} mm ズレています`;
    }
    return `不正解: ${pair} は本来の配置ではその辺で隣り合っていません`;
  }
  if (judgement.missingDeviceIds.length > 0) {
    return `まだ通っていない端末があります (${judgement.missingDeviceIds.join(", ")})。全 ${totalDevices} 台を一筆書きでなぞってください`;
  }
  return `全 ${totalDevices} 台を境目を跨いで一筆書きでなぞってください`;
};
