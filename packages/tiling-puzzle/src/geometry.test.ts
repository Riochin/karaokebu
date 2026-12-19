import { describe, expect, it } from "vitest";

import { contactSide, pinchEdge, worldEdge } from "#/geometry.ts";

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

describe("pinchEdge", () => {
  const size = { height: 140, width: 64 };

  it("reads the edge a stroke moves toward and ends at", () => {
    const points = [
      { x: 25, y: 74 },
      { x: 40, y: 72 },
      { x: 55, y: 71 },
      { x: 62, y: 70 },
    ];
    expect(pinchEdge(points, size)).toEqual({ edge: "right", offsetMm: 0 });
  });

  it("measures the stroke end from the center of the whole view, hidden part included", () => {
    const points = [
      { x: 25, y: 100 },
      { x: 62, y: 100 },
    ];
    const hidden = { bottom: 20, left: 0, right: 0, top: 0 };
    expect(pinchEdge(points, size, hidden)).toEqual({ edge: "right", offsetMm: 30 });
  });

  it("keeps the edge when the finger slides along it before lifting", () => {
    const points = [
      { x: 30, y: 60 },
      { x: 61, y: 60 },
      { x: 62, y: 75 },
    ];
    expect(pinchEdge(points, size)).toEqual({ edge: "right", offsetMm: 5 });
  });

  it("ignores a stroke that leaves the edge it started at", () => {
    const points = [
      { x: 63, y: 70 },
      { x: 54, y: 70 },
    ];
    expect(pinchEdge(points, size)).toBeNull();
  });

  it("ignores a stroke that starts at the edge and moves inward", () => {
    const points = [
      { x: 62, y: 70 },
      { x: 50, y: 70 },
      { x: 30, y: 70 },
    ];
    expect(pinchEdge(points, size)).toBeNull();
  });

  it("ignores a stroke that stops in the middle of the screen", () => {
    const points = [
      { x: 22, y: 70 },
      { x: 30, y: 70 },
      { x: 42, y: 70 },
    ];
    expect(pinchEdge(points, size)).toBeNull();
  });

  it("ignores a tap that does not move", () => {
    expect(
      pinchEdge(
        [
          { x: 1, y: 70 },
          { x: 2, y: 70 },
        ],
        size,
      ),
    ).toBeNull();
  });
});
