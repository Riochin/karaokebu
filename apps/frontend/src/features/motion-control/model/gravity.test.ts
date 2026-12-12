import { describe, expect, it } from "vitest";

import { screenGravity, worldGravity } from "#/features/motion-control/model/gravity.ts";

const g = 9.8;

describe("screenGravity", () => {
  it("平らに置いたときは画面内の重力が 0", () => {
    const v = screenGravity({ x: 0, y: 0 }, 0);
    expect(v.x).toBeCloseTo(0);
    expect(v.y).toBeCloseTo(0);
  });

  it("縦持ちで右側を下げると、画面の右へ転がる", () => {
    const v = screenGravity({ x: -g / 2, y: 0 }, 0);
    expect(v.x).toBeCloseTo(g / 2);
    expect(v.y).toBeCloseTo(0);
  });

  it("縦持ちで上側を下げると、画面の上 (y が負) へ転がる", () => {
    const v = screenGravity({ x: 0, y: -g / 2 }, 0);
    expect(v.y).toBeCloseTo(-g / 2);
  });

  it("画面が 90 度回転していると、端末の上端の方向が画面の左になる", () => {
    const v = screenGravity({ x: 0, y: -g / 2 }, 90);
    expect(v.x).toBeCloseTo(-g / 2);
    expect(v.y).toBeCloseTo(0);
  });

  it("反転の設定で向きを逆にできる", () => {
    const v = screenGravity({ x: -g / 2, y: 0 }, 0, true);
    expect(v.x).toBeCloseTo(-g / 2);
  });
});

describe("worldGravity", () => {
  it("端末のワールド上の回転に合わせて向きを変え、mm/s² に拡大する", () => {
    const v = worldGravity({ x: 1, y: 0 }, Math.PI / 2, 100);
    expect(v.x).toBeCloseTo(0);
    expect(v.y).toBeCloseTo(100);
  });
});
