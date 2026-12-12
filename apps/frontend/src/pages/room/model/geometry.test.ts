import { describe, expect, it } from "vitest";

import {
  arrangeInRow,
  boundsOf,
  findOpenings,
  KEYBOARD_STEP_MM,
  localToWorld,
  poseForKey,
  rotateQuarter,
  rotationDegrees,
  worldToLocal,
} from "#/pages/room/model/geometry.ts";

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

const sized = (id: string, widthMm: number, rotation = 0): Device => ({
  heightMm: 100,
  id,
  label: id,
  pose: { rotation, x: 0, y: 0 },
  widthMm,
});

describe("arrangeInRow", () => {
  it("隙間なく横一列に並べる", () => {
    expect(arrangeInRow([sized("a", 60), sized("b", 80)])).toEqual([
      { id: "a", pose: { rotation: 0, x: 30, y: 0 } },
      { id: "b", pose: { rotation: 0, x: 100, y: 0 } },
    ]);
  });
});

describe("boundsOf", () => {
  it("回転を考慮した外接矩形に余白を足す", () => {
    const bounds = boundsOf([sized("a", 60, Math.PI / 2)], 10);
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

describe("poseForKey", () => {
  const pose = { rotation: 0, x: 10, y: 20 };

  it("矢印キーで動かし、Shift を押すと細かく動かす", () => {
    expect(poseForKey(pose, { key: "ArrowRight", shiftKey: false })).toEqual({
      action: "移動しました",
      pose: { rotation: 0, x: 10 + KEYBOARD_STEP_MM.normal, y: 20 },
    });
    expect(poseForKey(pose, { key: "ArrowUp", shiftKey: true })?.pose.y).toBe(
      20 - KEYBOARD_STEP_MM.fine,
    );
  });

  it("R キーで 90 度回し、Shift で逆に回す", () => {
    expect(rotationDegrees(poseForKey(pose, { key: "r", shiftKey: false })?.pose ?? pose)).toBe(90);
    expect(rotationDegrees(poseForKey(pose, { key: "R", shiftKey: true })?.pose ?? pose)).toBe(270);
  });

  it("それ以外のキーでは何もしない", () => {
    expect(poseForKey(pose, { key: "a", shiftKey: false })).toBeNull();
  });
});
