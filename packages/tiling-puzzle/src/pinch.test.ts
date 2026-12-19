import { describe, expect, it } from "vitest";

import { addLinks, countGroups, ownPinches, resolvePinches, type PinchStroke } from "#/pinch.ts";

import type { Edge, Placement, TileSpec } from "#/geometry.ts";

const spec: TileSpec = { bodyHeightMm: 150, bodyWidthMm: 70, viewHeightMm: 140, viewWidthMm: 64 };
const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";
const C = "00000000-0000-4000-8000-00000000000c";

const stroke = (deviceId: string, edge: Edge, startAt: number): PinchStroke => ({
  deviceId,
  edge,
  endAt: startAt + 300,
  offsetMm: 0,
  startAt,
});

const strokeAt = (deviceId: string, edge: Edge, offsetMm: number): PinchStroke => ({
  ...stroke(deviceId, edge, 0),
  offsetMm,
});

const row: Placement[] = [
  { id: A, rotation: 0, x: 35, y: 75 },
  { id: B, rotation: 0, x: 105, y: 75 },
  { id: C, rotation: 0, x: 175, y: 75 },
];
const specs = new Map([A, B, C].map((id) => [id, spec]));

const outcomesOf = (strokes: PinchStroke[], placements = row) =>
  resolvePinches(placements, specs, strokes).map((r) => [
    r.outcome,
    r.strokes.map((s) => s.deviceId),
  ]);

describe("resolvePinches", () => {
  it("links two devices pinched apart across their shared border", () => {
    expect(
      outcomesOf([stroke(B, "left", 1100), stroke(A, "right", 1000), stroke(C, "left", 5000)]),
    ).toEqual([
      ["linked", [A, B]],
      ["alone", [C]],
    ]);
    expect(outcomesOf([stroke(C, "left", 0), stroke(B, "right", 100)])).toEqual([
      ["linked", [C, B]],
    ]);
  });

  it("does not pair two strokes on the same device", () => {
    expect(outcomesOf([stroke(A, "right", 1000), stroke(A, "left", 1100)])).toEqual([
      ["alone", [A]],
      ["alone", [A]],
    ]);
  });

  it("links both sides of a device pinched with two neighbors at once", () => {
    expect(
      outcomesOf([
        stroke(B, "left", 0),
        stroke(B, "right", 10),
        stroke(A, "right", 20),
        stroke(C, "left", 30),
      ]),
    ).toEqual([
      ["linked", [B, A]],
      ["linked", [B, C]],
    ]);
  });

  it("reports a device that is upside down", () => {
    expect(outcomesOf([stroke(A, "right", 0), stroke(B, "right", 0)])).toEqual([
      ["flipped", [A, B]],
    ]);
  });

  it("reports strokes that end more than 30mm apart along the shared border", () => {
    expect(outcomesOf([strokeAt(A, "right", -40), strokeAt(B, "left", -10)])).toEqual([
      ["linked", [A, B]],
    ]);
    expect(outcomesOf([strokeAt(A, "right", -40), strokeAt(B, "left", -9)])).toEqual([
      ["shifted", [A, B]],
    ]);
  });

  it("compares stroke positions after applying how far the devices are slid apart", () => {
    const slid: Placement[] = [
      { id: A, rotation: 0, x: 35, y: 75 },
      { id: B, rotation: 0, x: 105, y: 135 },
    ];
    expect(outcomesOf([strokeAt(A, "right", 50), strokeAt(B, "left", -10)], slid)).toEqual([
      ["linked", [A, B]],
    ]);
    expect(outcomesOf([strokeAt(A, "right", 0), strokeAt(B, "left", 0)], slid)).toEqual([
      ["shifted", [A, B]],
    ]);
  });

  it("reads stroke positions through each device's expected rotation", () => {
    const upsideDown: Placement[] = [
      { id: A, rotation: 0, x: 35, y: 75 },
      { id: B, rotation: 180, x: 105, y: 75 },
    ];
    expect(outcomesOf([strokeAt(A, "right", -20), strokeAt(B, "right", 20)], upsideDown)).toEqual([
      ["linked", [A, B]],
    ]);
    expect(outcomesOf([strokeAt(A, "right", 20), strokeAt(B, "right", 20)], upsideDown)).toEqual([
      ["shifted", [A, B]],
    ]);
  });

  it("reports devices that are not next to each other", () => {
    expect(outcomesOf([stroke(A, "right", 0), stroke(C, "left", 0)])).toEqual([["apart", [A, C]]]);
  });

  it("reads edges through each device's expected rotation", () => {
    const turned: Placement[] = [
      { id: A, rotation: 0, x: 35, y: 75 },
      { id: B, rotation: 90, x: 145, y: 75 },
    ];
    expect(outcomesOf([stroke(A, "right", 0), stroke(B, "bottom", 0)], turned)).toEqual([
      ["linked", [A, B]],
    ]);
  });
});

describe("ownPinches", () => {
  it("lists every edge the device pinched and prefers a linked outcome", () => {
    const results = resolvePinches(row, specs, [
      stroke(B, "left", 0),
      stroke(A, "right", 20),
      stroke(B, "right", 3000),
    ]);
    expect(ownPinches(results, B)).toEqual({
      outcome: "linked",
      strokes: [
        { edge: "left", outcome: "linked" },
        { edge: "right", outcome: "alone" },
      ],
    });
    expect(ownPinches(results, C)).toBeNull();
  });
});

describe("countGroups", () => {
  it("counts devices that are not linked yet as separate groups", () => {
    const ids = [A, B, C];
    const once = addLinks([], [{ a: B, b: A }]);
    expect(countGroups(ids, once)).toBe(2);
    expect(addLinks(once, [{ a: A, b: B }])).toHaveLength(1);
    expect(countGroups(ids, addLinks(once, [{ a: C, b: B }]))).toBe(1);
  });
});
