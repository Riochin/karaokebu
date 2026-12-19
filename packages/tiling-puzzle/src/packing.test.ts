import { describe, expect, it } from "vitest";

import { packRects, type Packing } from "#/packing.ts";

import type { Size } from "#/crop.ts";

type Box = { bottom: number; left: number; right: number; top: number };

const seeded = (seed: number) => {
  let state = seed;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) % 2 ** 32;
    return state / 2 ** 32;
  };
};

const randomSizes = (count: number, maxSide: number, random: () => number): Size[] =>
  Array.from({ length: count }, () => ({
    height: 1 + Math.floor(random() * maxSide),
    width: 1 + Math.floor(random() * maxSide),
  }));

const minSide = (sizes: readonly Size[]) =>
  Math.min(...sizes.flatMap((size) => [size.width, size.height]));

const overlap = (a: Box, b: Box) =>
  a.left < b.right && b.left < a.right && a.bottom < b.top && b.bottom < a.top;

const touch = (a: Box, b: Box, minContact: number) =>
  ((a.right === b.left || b.right === a.left) &&
    Math.min(a.top, b.top) - Math.max(a.bottom, b.bottom) >= minContact) ||
  ((a.top === b.bottom || b.top === a.bottom) &&
    Math.min(a.right, b.right) - Math.max(a.left, b.left) >= minContact);

const isConnected = (boxes: readonly Box[], minContact: number) => {
  const reached = new Set([0]);
  const queue = [0];
  for (let i = queue.shift(); i !== undefined; i = queue.shift()) {
    for (const [j, box] of boxes.entries()) {
      if (!reached.has(j) && touch(boxes[i], box, minContact)) {
        reached.add(j);
        queue.push(j);
      }
    }
  }
  return reached.size === boxes.length;
};

const boxesOf = (sizes: readonly Size[], packing: Packing): Box[] =>
  packing.rects.map(({ rotation, x, y }, i) => ({
    bottom: y,
    left: x,
    right: x + (rotation === 90 ? sizes[i].height : sizes[i].width),
    top: y + (rotation === 90 ? sizes[i].width : sizes[i].height),
  }));

const expectValid = (sizes: readonly Size[], packing: Packing) => {
  const boxes = boxesOf(sizes, packing);
  expect(boxes).toHaveLength(sizes.length);
  expect(boxes.every((box) => Number.isInteger(box.left) && Number.isInteger(box.bottom))).toBe(
    true,
  );
  expect(Math.min(...boxes.map((box) => box.left))).toBe(0);
  expect(Math.min(...boxes.map((box) => box.bottom))).toBe(0);
  expect(Math.max(...boxes.map((box) => box.right))).toBe(packing.width);
  expect(Math.max(...boxes.map((box) => box.top))).toBe(packing.height);
  for (const [i, a] of boxes.entries()) {
    for (const b of boxes.slice(i + 1)) {
      expect(overlap(a, b)).toBe(false);
    }
  }
  expect(isConnected(boxes, minSide(sizes))).toBe(true);
};

const searchWholeGrid = (sizes: readonly Size[]) => {
  const minContact = minSide(sizes);
  for (let side = 1; ; side++) {
    let area = Infinity;
    const boxes: Box[] = [];
    const place = (index: number) => {
      if (index === sizes.length) {
        if (isConnected(boxes, minContact)) {
          const width =
            Math.max(...boxes.map((box) => box.right)) - Math.min(...boxes.map((box) => box.left));
          const height =
            Math.max(...boxes.map((box) => box.top)) - Math.min(...boxes.map((box) => box.bottom));
          area = Math.min(area, width * height);
        }
        return;
      }
      const { height, width } = sizes[index];
      for (const [w, h] of width === height
        ? [[width, height]]
        : [
            [width, height],
            [height, width],
          ]) {
        for (let left = 0; left + w <= side; left++) {
          for (let bottom = 0; bottom + h <= side; bottom++) {
            const box = { bottom, left, right: left + w, top: bottom + h };
            if (boxes.every((other) => !overlap(other, box))) {
              boxes.push(box);
              place(index + 1);
              boxes.pop();
            }
          }
        }
      }
    };
    place(0);
    if (area < Infinity) {
      return { area, side };
    }
  }
};

const devices: Size[] = [
  { height: 2556, width: 1179 },
  { height: 2796, width: 1290 },
  { height: 2532, width: 1170 },
  { height: 1334, width: 750 },
  { height: 2400, width: 1080 },
  { height: 3120, width: 1440 },
  { height: 2340, width: 1080 },
  { height: 2732, width: 2048 },
  { height: 2360, width: 1640 },
  { height: 1600, width: 2560 },
];

describe("packRects", () => {
  it("returns nothing for no rectangles", () => {
    expect(packRects([], 1000)).toEqual({ exact: true, height: 0, rects: [], width: 0 });
  });

  it("places a single rectangle at the origin", () => {
    const sizes = [{ height: 5, width: 3 }];
    const packing = packRects(sizes, 1000);
    expectValid(sizes, packing);
    expect(packing.exact).toBe(true);
    expect([packing.width, packing.height].toSorted((a, b) => a - b)).toEqual([3, 5]);
  });

  it("fills a square exactly when the rectangles allow it", () => {
    const sizes = [
      { height: 2, width: 4 },
      { height: 4, width: 2 },
    ];
    const packing = packRects(sizes, 1000);
    expectValid(sizes, packing);
    expect(packing).toMatchObject({ exact: true, height: 4, width: 4 });
  });

  it("does not count corner contact or contact shorter than the shortest side", () => {
    const sizes = [
      { height: 2, width: 2 },
      { height: 2, width: 2 },
      { height: 2, width: 2 },
    ];
    const packing = packRects(sizes, 1000);
    expectValid(sizes, packing);
    expect(packing).toMatchObject({ exact: true, height: 4, width: 4 });
    const boxes = boxesOf(sizes, packing);
    expect(boxes.every((box) => box.left % 2 === 0 && box.bottom % 2 === 0)).toBe(true);
  });

  it("prefers the smaller area among layouts with the same longest side", () => {
    const sizes = [
      { height: 1, width: 4 },
      { height: 1, width: 1 },
    ];
    const packing = packRects(sizes, 1000);
    expectValid(sizes, packing);
    expect([packing.width, packing.height].toSorted((a, b) => a - b)).toEqual([2, 4]);
  });

  it.each([
    { cases: 40, count: 2, maxSide: 5 },
    { cases: 40, count: 3, maxSide: 4 },
    { cases: 12, count: 4, maxSide: 3 },
  ])("matches a search over the whole grid for $count rectangles", ({ cases, count, maxSide }) => {
    const random = seeded(count);
    for (let i = 0; i < cases; i++) {
      const sizes = randomSizes(count, maxSide, random);
      const packing = packRects(sizes, 10_000_000);
      expectValid(sizes, packing);
      expect(packing.exact).toBe(true);
      expect({
        area: packing.width * packing.height,
        side: Math.max(packing.width, packing.height),
      }).toEqual(searchWholeGrid(sizes));
    }
  });

  it("returns the greedy layout when it may not search at all", () => {
    const packing = packRects(devices, 0);
    expect(packing.exact).toBe(false);
    expectValid(devices, packing);
  });

  it("returns a layout no worse than the greedy one when the search is cut short", () => {
    const greedy = packRects(devices, 0);
    const packing = packRects(devices, 2000);
    expect(packing.exact).toBe(false);
    expectValid(devices, packing);
    const side = Math.max(packing.width, packing.height);
    const greedySide = Math.max(greedy.width, greedy.height);
    expect(side).toBeLessThanOrEqual(greedySide);
    if (side === greedySide) {
      expect(packing.width * packing.height).toBeLessThanOrEqual(greedy.width * greedy.height);
    }
  });
});
