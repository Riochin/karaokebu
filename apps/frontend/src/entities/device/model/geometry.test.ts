import { describe, expect, it } from "vitest";

import { findOpenings, localToWorld, worldToLocal } from "#/entities/device/model/geometry.ts";

import type { Device, Pose } from "room-protocol";

const device = (id: string, { rotation = 0, x = 0, y = 0 }: Partial<Pose> = {}): Device => ({
  heightMm: 140,
  id,
  label: id,
  pose: { rotation, x, y },
  widthMm: 70,
});

describe("worldToLocal / localToWorld", () => {
  it("回転した端末でも往復で元の座標に戻る", () => {
    const d = device("a", { rotation: Math.PI / 3, x: 10, y: 20 });
    const local = worldToLocal(d, { x: 33, y: -12 });
    const world = localToWorld(d, local);
    expect(world.x).toBeCloseTo(33);
    expect(world.y).toBeCloseTo(-12);
  });

  it("90 度回転した端末のローカル x 軸はワールドの y 軸になる", () => {
    const d = device("a", { rotation: Math.PI / 2, x: 0, y: 0 });
    const world = localToWorld(d, { x: 10, y: 0 });
    expect(world.x).toBeCloseTo(0);
    expect(world.y).toBeCloseTo(10);
  });
});

describe("findOpenings", () => {
  it("右隣に同じ大きさの端末を並べると右辺全体が穴になる", () => {
    const a = device("a", { x: 0, y: 0 });
    const b = device("b", { x: 70, y: 0 });
    expect(findOpenings(a, [b])).toEqual([{ edge: "right", from: -70, neighborId: "b", to: 70 }]);
    expect(findOpenings(b, [a])).toEqual([{ edge: "left", from: -70, neighborId: "a", to: 70 }]);
  });

  it("縦にずらして並べると重なっている区間だけが穴になる", () => {
    const a = device("a", { x: 0, y: 0 });
    const b = device("b", { x: 70, y: 100 });
    expect(findOpenings(a, [b])).toEqual([{ edge: "right", from: 30, neighborId: "b", to: 70 }]);
  });

  it("許容範囲内の隙間なら穴として扱い、離れすぎていれば壁のまま", () => {
    const a = device("a", { x: 0, y: 0 });
    expect(findOpenings(a, [device("b", { x: 80, y: 0 })])).toHaveLength(1);
    expect(findOpenings(a, [device("b", { x: 100, y: 0 })])).toHaveLength(0);
  });

  it("隣の端末が 90 度回転していても、接している辺の区間を求める", () => {
    const a = device("a", { x: 0, y: 0 });
    const b = device("b", { rotation: Math.PI / 2, x: 35 + 70, y: 0 });
    const opening = findOpenings(a, [b]).at(0);
    expect(opening?.edge).toBe("right");
    expect(opening?.from).toBeCloseTo(-35);
    expect(opening?.to).toBeCloseTo(35);
  });

  it("重なっている端末や斜めの端末とは穴を作らない", () => {
    const a = device("a", { x: 0, y: 0 });
    expect(findOpenings(a, [device("b", { x: 10, y: 0 })])).toEqual([]);
    expect(findOpenings(a, [device("b", { rotation: Math.PI / 6, x: 70, y: 0 })])).toEqual([]);
  });

  it("自分自身は無視する", () => {
    const a = device("a", { x: 0, y: 0 });
    expect(findOpenings(a, [a])).toEqual([]);
  });
});
