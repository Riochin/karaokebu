import { describe, expect, it } from "vitest";

import { contactSide, strokeCrossings, worldEdge } from "#/geometry.ts";

describe("worldEdge", () => {
  it("turns local edges clockwise with the device", () => {
    expect(worldEdge("top", 90)).toBe("right");
    expect(worldEdge("left", 180)).toBe("right");
    expect(worldEdge("bottom", 270)).toBe("right");
  });
});

describe("contactSide", () => {
  it("finds the side two touching rects share", () => {
    const a = { height: 150, width: 70, x: 0, y: 0 };
    expect(contactSide(a, { height: 150, width: 70, x: 70.5, y: 40 })?.edge).toBe("right");
    expect(contactSide(a, { height: 70, width: 150, x: -20, y: -70 })?.edge).toBe("top");
    expect(contactSide(a, { height: 150, width: 70, x: 90, y: 0 })).toBeNull();
  });
});

describe("strokeCrossings", () => {
  const size = { height: 140, width: 64 };

  it("reads the edges a stroke came in through and left through", () => {
    const points = [
      { x: 1, y: 20 },
      { x: 12, y: 21 },
      { x: 32, y: 22 },
      { x: 50, y: 40 },
      { x: 52, y: 120 },
      { x: 40, y: 132 },
      { x: 30, y: 139 },
    ];
    expect(strokeCrossings(points, size)).toEqual({ enter: "left", exit: "bottom" });
  });

  it("ignores ends that start or stop in the middle of the screen", () => {
    const points = [
      { x: 22, y: 70 },
      { x: 30, y: 70 },
      { x: 42, y: 70 },
    ];
    expect(strokeCrossings(points, size)).toEqual({ enter: null, exit: null });
  });
});
