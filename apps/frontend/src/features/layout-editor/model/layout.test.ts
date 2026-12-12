import { describe, expect, it } from "vitest";

import {
  arrangeInRow,
  boundsOf,
  rotateQuarter,
  rotationDegrees,
} from "#/features/layout-editor/model/layout.ts";

import type { Device } from "room-protocol";

const device = (id: string, widthMm: number, rotation = 0): Device => ({
  heightMm: 100,
  id,
  label: id,
  pose: { rotation, x: 0, y: 0 },
  widthMm,
});

describe("arrangeInRow", () => {
  it("隙間なく横一列に並べる", () => {
    expect(arrangeInRow([device("a", 60), device("b", 80)])).toEqual([
      { id: "a", pose: { rotation: 0, x: 30, y: 0 } },
      { id: "b", pose: { rotation: 0, x: 100, y: 0 } },
    ]);
  });
});

describe("boundsOf", () => {
  it("回転を考慮した外接矩形に余白を足す", () => {
    const bounds = boundsOf([device("a", 60, Math.PI / 2)], 10);
    expect(bounds.minX).toBeCloseTo(-60);
    expect(bounds.maxX).toBeCloseTo(60);
    expect(bounds.minY).toBeCloseTo(-40);
    expect(bounds.maxY).toBeCloseTo(40);
  });
});

describe("rotateQuarter", () => {
  it("90 度ずつ回し、一周したら 0 に戻る", () => {
    let pose = { rotation: 0, x: 1, y: 2 };
    pose = rotateQuarter(pose, 1);
    expect(rotationDegrees(pose)).toBe(90);
    pose = rotateQuarter(rotateQuarter(rotateQuarter(pose, 1), 1), 1);
    expect(rotationDegrees(pose)).toBe(0);
    expect(rotationDegrees(rotateQuarter(pose, -1))).toBe(270);
    expect(pose.x).toBe(1);
  });
});
