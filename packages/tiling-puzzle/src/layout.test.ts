import { describe, expect, it } from "vitest";

import { bodyRect, rectsOverlap, type TileSpec } from "#/geometry.ts";
import { generateLayout, isOnPerimeter, neighborsOf } from "#/layout.ts";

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
      const placements = generateLayout(tiles, seeded(seed));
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
});

describe("isOnPerimeter", () => {
  it("excludes a tile that is surrounded on every side", () => {
    const square: TileSpec = {
      bodyHeightMm: 100,
      bodyWidthMm: 100,
      viewHeightMm: 90,
      viewWidthMm: 90,
    };
    const placements = [-1, 0, 1].flatMap((gy) =>
      [-1, 0, 1].map((gx) => ({
        id: `00000000-0000-4000-8000-00000000000${(gy + 1) * 3 + gx + 1}`,
        rotation: 0 as const,
        x: 150 + gx * 100,
        y: 150 + gy * 100,
      })),
    );
    const specs = new Map(placements.map((p) => [p.id, square]));
    const onPerimeter = placements.filter((p) => isOnPerimeter(p.id, placements, specs));
    expect(onPerimeter).toHaveLength(8);
    expect(onPerimeter.map((p) => p.x === 150 && p.y === 150)).not.toContain(true);
  });
});
