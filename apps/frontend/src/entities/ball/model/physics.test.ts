import { describe, expect, it } from "vitest";

import {
  applyImpulse,
  BALL_RADIUS_MM,
  clampIntoDevice,
  stepBall,
} from "#/entities/ball/model/physics.ts";

import type { Opening } from "#/entities/device/index.ts";
import type { Vec } from "#/shared/lib/vector/index.ts";

import type { Ball, Device } from "room-protocol";

const device = (rotation = 0, x = 0, y = 0): Device => ({
  heightMm: 140,
  id: "00000000-0000-4000-8000-000000000001",
  label: "a",
  pose: { rotation, x, y },
  widthMm: 70,
});

const noFriction = { damping: 0, radius: BALL_RADIUS_MM, restitution: 1 };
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
      params: noFriction,
    });
    expect(next.vx).toBeCloseTo(100);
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
      params: { ...noFriction, restitution: 0.5 },
    });
    expect(result.bounced).toBe(true);
    expect(result.exit).toBeNull();
    expect(result.ball.vx).toBeCloseTo(-100);
    expect(result.ball.x).toBeLessThanOrEqual(35 - BALL_RADIUS_MM);
  });

  it("穴の区間を通ると隣の端末への受け渡しを返す", () => {
    const openings: Opening[] = [{ edge: "right", from: -20, neighborId: "b", to: 20 }];
    const result = stepBall({
      ball: ball(30, 0, { x: 300, y: 0 }),
      device: device(),
      dt: 0.05,
      gravity: zero,
      openings,
      params: noFriction,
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
      params: noFriction,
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
      params: noFriction,
    });
    expect(next.vy).toBeCloseTo(100);
    expect(next.vx).toBeCloseTo(0);
  });

  it("大きな dt でも壁をすり抜けない", () => {
    const { ball: next } = stepBall({
      ball: ball(0, 0, { x: 2500, y: 0 }),
      device: device(),
      dt: 0.5,
      gravity: zero,
      openings: [],
      params: noFriction,
    });
    expect(Math.abs(next.x)).toBeLessThanOrEqual(35 - BALL_RADIUS_MM + 1e-9);
  });
});

describe("clampIntoDevice", () => {
  it("隙間を越えて画面外に置かれたボールを画面内へ戻す", () => {
    const clamped = clampIntoDevice(ball(-40, 10, { x: 100, y: 0 }), device());
    expect(clamped.x).toBeCloseTo(-35 + BALL_RADIUS_MM);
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
    expect(fast.vx).toBeCloseTo(2500);
  });
});
