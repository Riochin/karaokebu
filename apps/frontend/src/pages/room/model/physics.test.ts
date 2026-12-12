import { describe, expect, it } from "vitest";

import {
  applyImpulse,
  clampIntoDevice,
  flickVelocity,
  PHYSICS,
  screenGravity,
  stepBall,
} from "#/pages/room/model/physics.ts";

import type { Opening, Vec } from "#/pages/room/model/geometry.ts";

import type { Ball, Device } from "room-protocol";

const device = (rotation = 0, x = 0, y = 0): Device => ({
  heightMm: 140,
  id: "00000000-0000-4000-8000-000000000001",
  label: "a",
  pose: { rotation, x, y },
  widthMm: 70,
});

const zero = { x: 0, y: 0 };

const ball = (x: number, y: number, v: Vec = zero): Ball => ({ vx: v.x, vy: v.y, x, y });

describe("stepBall", () => {
  it("重力の向きに加速して転がる", () => {
    const { ball: next } = stepBall({
      ball: ball(0, 0),
      device: device(),
      dt: 0.1,
      gravity: { x: 1000, y: 0 },
      openings: [],
    });
    expect(next.vx).toBeGreaterThan(95);
    expect(next.vx).toBeLessThan(100);
    expect(next.x).toBeGreaterThan(0);
    expect(next.y).toBeCloseTo(0);
  });

  it("穴のない辺では跳ね返り、反発係数の分だけ速度が落ちる", () => {
    const result = stepBall({
      ball: ball(25, 0, { x: 200, y: 0 }),
      device: device(),
      dt: 0.05,
      gravity: zero,
      openings: [],
    });
    expect(result.bounced).toBe(true);
    expect(result.exit).toBeNull();
    expect(result.ball.vx).toBeLessThan(0);
    expect(result.ball.vx).toBeGreaterThan(-200 * PHYSICS.restitution);
    expect(result.ball.x).toBeLessThanOrEqual(35 - PHYSICS.radiusMm);
  });

  it("穴の区間を通ると隣の端末への受け渡しを返す", () => {
    const openings: Opening[] = [{ edge: "right", from: -20, neighborId: "b", to: 20 }];
    const result = stepBall({
      ball: ball(30, 0, { x: 300, y: 0 }),
      device: device(),
      dt: 0.05,
      gravity: zero,
      openings,
    });
    expect(result.exit).toEqual({ edge: "right", neighborId: "b" });
    expect(result.ball.x).toBeGreaterThan(35);
  });

  it("穴の区間の外では、同じ辺でも壁として跳ね返る", () => {
    const openings: Opening[] = [{ edge: "right", from: -20, neighborId: "b", to: 20 }];
    const result = stepBall({
      ball: ball(30, 50, { x: 300, y: 0 }),
      device: device(),
      dt: 0.05,
      gravity: zero,
      openings,
    });
    expect(result.exit).toBeNull();
    expect(result.bounced).toBe(true);
  });

  it("端末が回転していても、ワールド座標の重力で正しい向きに転がる", () => {
    const rotated = device(Math.PI / 2, 100, 100);
    const { ball: next } = stepBall({
      ball: ball(100, 100),
      device: rotated,
      dt: 0.1,
      gravity: { x: 0, y: 1000 },
      openings: [],
    });
    expect(next.vy).toBeGreaterThan(95);
    expect(next.vx).toBeCloseTo(0);
  });

  it("大きな dt でも壁をすり抜けない", () => {
    const { ball: next } = stepBall({
      ball: ball(0, 0, { x: 2500, y: 0 }),
      device: device(),
      dt: 0.5,
      gravity: zero,
      openings: [],
    });
    expect(Math.abs(next.x)).toBeLessThanOrEqual(35 - PHYSICS.radiusMm + 1e-9);
  });
});

describe("clampIntoDevice", () => {
  it("隙間を越えて画面外に置かれたボールを画面内へ戻す", () => {
    const clamped = clampIntoDevice(ball(-40, 10, { x: 100, y: 0 }), device());
    expect(clamped.x).toBeCloseTo(-35 + PHYSICS.radiusMm);
    expect(clamped.y).toBeCloseTo(10);
    expect(clamped.vx).toBe(100);
  });
});

describe("applyImpulse", () => {
  it("はじいた分だけ速度を足し、上限を超えない", () => {
    expect(applyImpulse(ball(0, 0, { x: 10, y: 0 }), { x: 5, y: 5 })).toEqual(
      ball(0, 0, { x: 15, y: 5 }),
    );
    const fast = applyImpulse(ball(0, 0), { x: 1e6, y: 0 });
    expect(fast.vx).toBeCloseTo(PHYSICS.maxSpeedMmPerS);
  });
});

const g = 9.8;

describe("screenGravity", () => {
  it("平らに置いたときは画面内の重力が 0", () => {
    const v = screenGravity({ x: 0, y: 0 }, 0, false);
    expect(v.x).toBeCloseTo(0);
    expect(v.y).toBeCloseTo(0);
  });

  it("縦持ちで右側を下げると、画面の右へ転がる", () => {
    const v = screenGravity({ x: -g / 2, y: 0 }, 0, false);
    expect(v.x).toBeCloseTo(g / 2);
    expect(v.y).toBeCloseTo(0);
  });

  it("縦持ちで上側を下げると、画面の上 (y が負) へ転がる", () => {
    const v = screenGravity({ x: 0, y: -g / 2 }, 0, false);
    expect(v.y).toBeCloseTo(-g / 2);
  });

  it("画面が 90 度回転していると、端末の上端の方向が画面の左になる", () => {
    const v = screenGravity({ x: 0, y: -g / 2 }, 90, false);
    expect(v.x).toBeCloseTo(-g / 2);
    expect(v.y).toBeCloseTo(0);
  });

  it("反転の設定で向きを逆にできる", () => {
    const v = screenGravity({ x: -g / 2, y: 0 }, 0, true);
    expect(v.x).toBeCloseTo(-g / 2);
  });
});

describe("flickVelocity", () => {
  it("直近の移動から mm/s の速度を求める", () => {
    const v = flickVelocity(
      [
        { t: 0, x: 0, y: 0 },
        { t: 50, x: 50, y: -25 },
      ],
      0.2,
    );
    expect(v?.x).toBeCloseTo(200);
    expect(v?.y).toBeCloseTo(-100);
  });

  it("古い移動は無視して、指を離す直前の速さを使う", () => {
    const v = flickVelocity(
      [
        { t: 0, x: 0, y: 0 },
        { t: 500, x: 0, y: 0 },
        { t: 550, x: 100, y: 0 },
      ],
      1,
    );
    expect(v?.x).toBeCloseTo(2000);
  });

  it("ゆっくり動かしたりタップしたりしただけでは、はじいたことにしない", () => {
    expect(flickVelocity([{ t: 0, x: 0, y: 0 }], 1)).toBeNull();
    expect(
      flickVelocity(
        [
          { t: 0, x: 0, y: 0 },
          { t: 100, x: 1, y: 0 },
        ],
        0.2,
      ),
    ).toBeNull();
  });
});
