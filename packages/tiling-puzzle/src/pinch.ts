import { oppositeEdge, worldEdge, type Edge, type Placement, type TileSpec } from "#/geometry.ts";
import { neighborsOf } from "#/layout.ts";

export type PinchStroke = { deviceId: string; edge: Edge; startAt: number; endAt: number };

export type Link = { a: string; b: string };

export const PINCH_OUTCOMES = ["linked", "flipped", "apart", "alone"] as const;

export type PinchOutcome = (typeof PINCH_OUTCOMES)[number];

export type PinchResult = {
  outcome: PinchOutcome;
  strokes: { deviceId: string; edge: Edge }[];
};

const PINCH_MAX_START_GAP_MS = 500;

const pairPinches = (strokes: readonly PinchStroke[]) => {
  const sorted = strokes.toSorted((a, b) => a.startAt - b.startAt);
  const pairs: [PinchStroke, PinchStroke][] = [];
  const alone: PinchStroke[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const current = sorted[i];
    const next = sorted.at(i + 1);
    if (
      next &&
      next.deviceId !== current.deviceId &&
      next.startAt - current.startAt <= PINCH_MAX_START_GAP_MS
    ) {
      pairs.push([current, next]);
      i++;
    } else {
      alone.push(current);
    }
  }
  return { alone, pairs };
};

const judgePinch = (
  placements: readonly Placement[],
  specs: ReadonlyMap<string, TileSpec>,
  [a, b]: readonly [PinchStroke, PinchStroke],
): Exclude<PinchOutcome, "alone"> => {
  const rotationA = placements.find((p) => p.id === a.deviceId)?.rotation;
  const rotationB = placements.find((p) => p.id === b.deviceId)?.rotation;
  const contacts = neighborsOf(a.deviceId, placements, specs).filter((n) => n.id === b.deviceId);
  if (rotationA === undefined || rotationB === undefined || contacts.length === 0) {
    return "apart";
  }
  const outward = worldEdge(a.edge, rotationA);
  const facing = contacts.some((n) => n.edge === outward);
  return facing && worldEdge(b.edge, rotationB) === oppositeEdge(outward) ? "linked" : "flipped";
};

export const resolvePinches = (
  placements: readonly Placement[],
  specs: ReadonlyMap<string, TileSpec>,
  strokes: readonly PinchStroke[],
): PinchResult[] => {
  const { pairs, alone } = pairPinches(strokes);
  return [
    ...pairs.map(([a, b]) => ({
      outcome: judgePinch(placements, specs, [a, b]),
      strokes: [
        { deviceId: a.deviceId, edge: a.edge },
        { deviceId: b.deviceId, edge: b.edge },
      ],
    })),
    ...alone.map(({ deviceId, edge }) => ({
      outcome: "alone" as const,
      strokes: [{ deviceId, edge }],
    })),
  ];
};

export const addLinks = (links: readonly Link[], added: readonly Link[]): Link[] => {
  const merged = [...links];
  for (const { a, b } of added) {
    const [first, second] = a < b ? [a, b] : [b, a];
    if (!merged.some((l) => l.a === first && l.b === second)) {
      merged.push({ a: first, b: second });
    }
  }
  return merged;
};

export const countGroups = (ids: readonly string[], links: readonly Link[]) => {
  const parent = new Map(ids.map((id) => [id, id]));
  const root = (id: string): string => {
    const up = parent.get(id) ?? id;
    return up === id ? id : root(up);
  };
  for (const { a, b } of links) {
    if (parent.has(a) && parent.has(b)) {
      parent.set(root(a), root(b));
    }
  }
  return new Set(ids.map((id) => root(id))).size;
};
