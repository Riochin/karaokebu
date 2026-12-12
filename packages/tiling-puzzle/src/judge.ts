import { oppositeEdge, worldEdge, type Edge, type Placement, type TileSpec } from "#/geometry.ts";
import { isOnPerimeter, neighborsOf } from "#/layout.ts";

export type TraceSegment = {
  deviceId: string;
  enter: Edge | null;
  exit: Edge | null;
  startAt: number;
  endAt: number;
};

export type Judgement = {
  ok: boolean;
  matched: number;
  total: number;
  orientationOk: boolean;
  unvisited: number;
};

export const JUDGE = { maxGapMs: 800, passRatio: 0.8 } as const;

export const judgeTrace = (
  placements: readonly Placement[],
  specs: ReadonlyMap<string, TileSpec>,
  segments: readonly TraceSegment[],
): Judgement => {
  const sorted = segments.toSorted((a, b) => a.startAt - b.startAt);
  const rotationOf = new Map(placements.map((p) => [p.id, p.rotation]));
  const transitions = sorted.slice(1).flatMap((to, i) => {
    const from = sorted[i];
    const fromRotation = rotationOf.get(from.deviceId);
    const toRotation = rotationOf.get(to.deviceId);
    const crossed =
      from.deviceId !== to.deviceId &&
      from.exit !== null &&
      to.enter !== null &&
      to.startAt - from.endAt <= JUDGE.maxGapMs &&
      fromRotation !== undefined &&
      toRotation !== undefined;
    if (!crossed || !from.exit || !to.enter) {
      return [];
    }
    const outward = worldEdge(from.exit, fromRotation);
    const inward = worldEdge(to.enter, toRotation);
    const orientationOk = inward === oppositeEdge(outward);
    const touching = neighborsOf(from.deviceId, placements, specs).some(
      (n) => n.id === to.deviceId && n.edge === outward,
    );
    return [
      { from: from.deviceId, matched: orientationOk && touching, orientationOk, to: to.deviceId },
    ];
  });
  const visited = new Set(transitions.flatMap((t) => [t.from, t.to]));
  const unvisited = placements.filter(
    (p) => !visited.has(p.id) && isOnPerimeter(p.id, placements, specs),
  ).length;
  const matched = transitions.filter((t) => t.matched).length;
  const total = transitions.length;
  const orientationOk = transitions.every((t) => t.orientationOk);
  return {
    matched,
    ok: total > 0 && orientationOk && unvisited === 0 && matched / total >= JUDGE.passRatio,
    orientationOk,
    total,
    unvisited,
  };
};
