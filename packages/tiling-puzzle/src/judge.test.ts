import { describe, expect, it } from "vitest";

import { judgeTrace, type TraceSegment } from "#/judge.ts";

import type { Edge, Placement, TileSpec } from "#/geometry.ts";

const spec: TileSpec = { bodyHeightMm: 150, bodyWidthMm: 70, viewHeightMm: 140, viewWidthMm: 64 };
const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";
const C = "00000000-0000-4000-8000-00000000000c";

const segments = (steps: [string, Edge | null, Edge | null][]): TraceSegment[] =>
  steps.map(([deviceId, enter, exit], i) => ({
    deviceId,
    endAt: i * 1000 + 900,
    enter,
    exit,
    startAt: i * 1000,
  }));

describe("judgeTrace", () => {
  const row: Placement[] = [
    { id: A, rotation: 0, x: 35, y: 75 },
    { id: B, rotation: 0, x: 105, y: 75 },
    { id: C, rotation: 0, x: 175, y: 75 },
  ];
  const specs = new Map([A, B, C].map((id) => [id, spec]));

  it("passes a trace around a correctly built row", () => {
    const result = judgeTrace(
      row,
      specs,
      segments([
        [A, null, "right"],
        [B, "left", "right"],
        [C, "left", "left"],
        [B, "right", "left"],
        [A, "right", null],
      ]),
    );
    expect(result).toMatchObject({
      matched: 4,
      ok: true,
      orientationOk: true,
      total: 4,
      unvisited: 0,
    });
  });

  it("fails when one tile is upside down", () => {
    const result = judgeTrace(
      row,
      specs,
      segments([
        [A, null, "right"],
        [B, "right", "left"],
        [C, "left", "left"],
        [B, "left", "right"],
        [A, "right", null],
      ]),
    );
    expect(result.ok).toBe(false);
    expect(result.orientationOk).toBe(false);
  });

  it("fails when part of the outline is never traced", () => {
    const result = judgeTrace(
      row,
      specs,
      segments([
        [A, null, "right"],
        [B, "left", null],
      ]),
    );
    expect(result).toMatchObject({ ok: false, unvisited: 1 });
  });

  it("reads edges through each tile's expected rotation", () => {
    const turned: Placement[] = [
      { id: A, rotation: 0, x: 35, y: 75 },
      { id: B, rotation: 90, x: 145, y: 75 },
      { id: C, rotation: 0, x: 255, y: 75 },
    ];
    const result = judgeTrace(
      turned,
      specs,
      segments([
        [A, null, "right"],
        [B, "bottom", "top"],
        [C, "left", "left"],
        [B, "top", "bottom"],
        [A, "right", null],
      ]),
    );
    expect(result.ok).toBe(true);
  });

  it("does not link strokes separated by a long pause", () => {
    const result = judgeTrace(row, specs, [
      { deviceId: A, endAt: 1000, enter: null, exit: "right", startAt: 0 },
      { deviceId: B, endAt: 3000, enter: "left", exit: null, startAt: 2500 },
    ]);
    expect(result.total).toBe(0);
  });
});
