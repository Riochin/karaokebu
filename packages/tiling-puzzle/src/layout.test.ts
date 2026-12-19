import { describe, expect, it } from "vitest";

import {
  bodyRect,
  rectsOverlap,
  unionBounds,
  viewRect,
  type Placement,
  type TileSpec,
} from "#/geometry.ts";
import {
  extendLayout,
  generateLayout,
  isConnectedLayout,
  layoutProblems,
  neighborsOf,
  normalizeLayout,
  shrinkLayout,
  snapPlacement,
  topsMeet,
} from "#/layout.ts";

const phone: TileSpec = {
  bodyHeightMm: 147.6,
  bodyWidthMm: 71.6,
  viewHeightMm: 130,
  viewWidthMm: 64.9,
};
const tablet: TileSpec = {
  bodyHeightMm: 248.6,
  bodyWidthMm: 179.5,
  viewHeightMm: 220,
  viewWidthMm: 158,
};

const seeded = (seed: number) => {
  let state = seed;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) % 2 ** 32;
    return state / 2 ** 32;
  };
};

const tilesFor = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
    spec: i === 0 ? tablet : phone,
  }));

describe("generateLayout", () => {
  it.each([2, 3, 6, 10])("places %i tiles as one connected group without overlaps", (count) => {
    for (let seed = 1; seed <= 20; seed++) {
      const tiles = tilesFor(count);
      const specs = new Map(tiles.map((t) => [t.id, t.spec]));
      const placements = generateLayout(tiles, seeded(seed), 1);
      expect(placements).toHaveLength(count);
      const rects = placements.map((p) => bodyRect(p, specs.get(p.id) ?? phone));
      for (const [i, a] of rects.entries()) {
        for (const b of rects.slice(i + 1)) {
          expect(rectsOverlap(a, b)).toBe(false);
        }
        expect(a.x).toBeGreaterThanOrEqual(-0.5);
        expect(a.y).toBeGreaterThanOrEqual(-0.5);
      }
      const reached = new Set([placements[0].id]);
      const queue = [placements[0].id];
      while (queue.length > 0) {
        for (const n of neighborsOf(queue.shift() ?? "", placements, specs)) {
          if (!reached.has(n.id)) {
            reached.add(n.id);
            queue.push(n.id);
          }
        }
      }
      expect(reached.size).toBe(count);
      expect(placements.every((p) => Number.isInteger(p.x) && Number.isInteger(p.y))).toBe(true);
    }
  });

  it.each([
    { long: "width", mediaAspect: 16 / 9, short: "height" },
    { long: "height", mediaAspect: 9 / 16, short: "width" },
  ] as const)(
    "turns the whole group so its $long follows the media's longer side",
    ({ long, mediaAspect, short }) => {
      for (let seed = 1; seed <= 40; seed++) {
        const tiles = tilesFor(4);
        const specs = new Map(tiles.map((t) => [t.id, t.spec]));
        const bounds = unionBounds(
          generateLayout(tiles, seeded(seed), mediaAspect).map((p) =>
            viewRect(p, specs.get(p.id) ?? phone),
          ),
        );
        expect(bounds[long]).toBeGreaterThanOrEqual(bounds[short]);
      }
    },
  );
});

const placedOf = (placement: Placement, spec: TileSpec) => ({
  placement,
  rect: bodyRect(placement, spec),
});

describe("topsMeet", () => {
  const id = "00000000-0000-4000-8000-000000000000";

  it("rejects two phones whose top edges face each other", () => {
    const upper = placedOf({ id, rotation: 180, x: 0, y: 0 }, phone);
    const lower = placedOf({ id, rotation: 0, x: 30, y: phone.bodyHeightMm }, phone);
    expect(topsMeet(upper, lower)).toBe(true);
  });

  it("accepts phones side by side and top to bottom", () => {
    const base = placedOf({ id, rotation: 0, x: 0, y: 0 }, phone);
    const beside = placedOf({ id, rotation: 0, x: phone.bodyWidthMm, y: 0 }, phone);
    const below = placedOf({ id, rotation: 0, x: 0, y: phone.bodyHeightMm }, phone);
    expect(topsMeet(base, beside)).toBe(false);
    expect(topsMeet(base, below)).toBe(false);
  });

  it("never appears in a generated layout", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const tiles = tilesFor(8);
      const specs = new Map(tiles.map((t) => [t.id, t.spec]));
      const placed = generateLayout(tiles, seeded(seed), 1).map((p) =>
        placedOf(p, specs.get(p.id) ?? phone),
      );
      for (const [i, a] of placed.entries()) {
        for (const b of placed.slice(i + 1)) {
          expect(topsMeet(a, b)).toBe(false);
        }
      }
    }
  });
});

describe("extendLayout and shrinkLayout", () => {
  it("adds a tile next to the existing ones without moving them apart", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const tiles = tilesFor(4);
      const specs = new Map(tiles.map((t) => [t.id, t.spec]));
      const before = generateLayout(tiles.slice(0, 3), seeded(seed), 1);
      const after = extendLayout({ placements: before, specs }, tiles[3], seeded(seed + 100));
      expect(after).toHaveLength(4);
      expect(isConnectedLayout(after, specs)).toBe(true);
      const [a, b] = before;
      const movedA = after.find((p) => p.id === a.id);
      const movedB = after.find((p) => p.id === b.id);
      expect((movedA?.x ?? 0) - (movedB?.x ?? 0)).toBe(a.x - b.x);
      expect((movedA?.y ?? 0) - (movedB?.y ?? 0)).toBe(a.y - b.y);
      expect(movedA?.rotation).toBe(a.rotation);
    }
  });

  it("removes a tile and reports whether the rest is still one group", () => {
    const aligned = [0, 1, 2].map((i) => ({
      id: tilesFor(4)[i + 1].id,
      rotation: 0 as const,
      x: 72 * i,
      y: 0,
    }));
    const specs = new Map(aligned.map((p) => [p.id, { ...phone, bodyWidthMm: 72 }]));
    expect(isConnectedLayout(aligned, specs)).toBe(true);
    expect(isConnectedLayout(shrinkLayout(aligned, specs, aligned[2].id), specs)).toBe(true);
    const withoutMiddle = shrinkLayout(aligned, specs, aligned[1].id);
    expect(withoutMiddle).toHaveLength(2);
    expect(isConnectedLayout(withoutMiddle, specs)).toBe(false);
  });
});

const row = (bx: number, cx: number, dy = 0): Placement[] => [
  { id: "a", rotation: 0, x: 0, y: dy },
  { id: "b", rotation: 0, x: bx, y: dy },
  { id: "c", rotation: 0, x: cx, y: dy },
];

describe("arranging by hand", () => {
  const specs = new Map([
    ["a", phone],
    ["b", phone],
    ["c", phone],
  ]);
  const w = phone.bodyWidthMm;

  it("finds no problem in a touching row", () => {
    expect(layoutProblems(row(w, 2 * w), specs)).toEqual(new Set());
  });

  it("marks both phones that overlap", () => {
    expect(layoutProblems(row(w / 2, 2 * w + 10), specs)).toEqual(new Set(["a", "b", "c"]));
    expect(layoutProblems(row(w / 2, w / 2 + w), specs)).toEqual(new Set(["a", "b"]));
  });

  it("marks the phones apart from the largest group", () => {
    expect(layoutProblems(row(w, 3 * w), specs)).toEqual(new Set(["c"]));
  });

  it("snaps a phone onto a nearby side", () => {
    const placements = row(w, 3 * w);
    const snapped = snapPlacement({ id: "c", rotation: 0, x: 2 * w + 14, y: 3 }, placements, specs);
    expect(snapped.x).toBeCloseTo(2 * w);
    expect(snapped.y).toBe(3);
  });

  it("leaves a phone alone when nothing is near", () => {
    const moving: Placement = { id: "c", rotation: 0, x: 2 * w + 30, y: 0 };
    expect(snapPlacement(moving, row(w, 3 * w), specs)).toEqual(moving);
  });

  it("snaps a turned phone by its turned body", () => {
    const placements = row(w, 3 * w);
    const turned = snapPlacement(
      { id: "c", rotation: 90, x: 1.5 * w + phone.bodyHeightMm / 2 + 4, y: 0 },
      placements,
      specs,
    );
    expect(turned.x).toBeCloseTo(1.5 * w + phone.bodyHeightMm / 2);
  });

  it("moves the layout back to the origin without changing its shape", () => {
    const moved = normalizeLayout(row(w, 2 * w, -300), specs);
    expect(moved[1].x - moved[0].x).toBeCloseTo(w);
    expect(Math.min(...moved.map((p) => p.x - w / 2))).toBeGreaterThanOrEqual(0);
    expect(Math.min(...moved.map((p) => p.x - w / 2))).toBeLessThan(1);
    expect(isConnectedLayout(moved, specs)).toBe(true);
  });
});
