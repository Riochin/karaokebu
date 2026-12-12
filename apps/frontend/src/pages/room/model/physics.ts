import {
  add,
  EDGE_AXES,
  halfExtent,
  localToWorld,
  rotate,
  scale,
  worldToLocal,
  type Edge,
  type Opening,
  type Vec,
} from "#/pages/room/model/geometry.ts";

import type { Ball, Device } from "room-protocol";

export const PHYSICS = {
  damping: 0.35,
  maxSpeedMmPerS: 2500,
  maxSubstepS: 1 / 120,
  radiusMm: 7,
  restitution: 0.55,
  tiltMmPerS2: 350,
};

const clampSpeed = (v: Vec): Vec => {
  const speed = Math.hypot(v.x, v.y);
  return speed > PHYSICS.maxSpeedMmPerS ? scale(v, PHYSICS.maxSpeedMmPerS / speed) : v;
};

export const stepBall = ({
  ball,
  device,
  openings,
  gravity,
  dt,
}: {
  ball: Ball;
  device: Device;
  openings: readonly Opening[];
  gravity: Vec;
  dt: number;
}) => {
  const localGravity = rotate(gravity, -device.pose.rotation);
  let p = worldToLocal(device, ball);
  let v = rotate({ x: ball.vx, y: ball.vy }, -device.pose.rotation);
  let bounced = false;
  let exit: { neighborId: string; edge: Edge } | null = null;
  const substeps = Math.max(1, Math.ceil(dt / PHYSICS.maxSubstepS));
  const h = dt / substeps;
  for (let i = 0; i < substeps && !exit; i++) {
    const accelerated = add(v, scale(localGravity, h));
    v = clampSpeed(scale(accelerated, Math.exp(-PHYSICS.damping * h)));
    p = add(p, scale(v, h));
    for (const edge of ["top", "right", "bottom", "left"] as const) {
      const { normal, tangent, sign } = EDGE_AXES[edge];
      const boundary = halfExtent(device, normal);
      const along = p[tangent];
      const opening = openings.find((o) => o.edge === edge && o.from <= along && along <= o.to);
      if (opening && sign * p[normal] > boundary) {
        exit = { edge, neighborId: opening.neighborId };
        break;
      }
      if (!opening && sign * p[normal] + PHYSICS.radiusMm > boundary) {
        p = { ...p, [normal]: sign * (boundary - PHYSICS.radiusMm) };
        if (sign * v[normal] > 0) {
          v = { ...v, [normal]: -v[normal] * PHYSICS.restitution };
          bounced = true;
        }
      }
    }
  }
  const position = localToWorld(device, p);
  const velocity = rotate(v, device.pose.rotation);
  return { ball: { vx: velocity.x, vy: velocity.y, x: position.x, y: position.y }, bounced, exit };
};

export const clampIntoDevice = (ball: Ball, device: Device): Ball => {
  const p = worldToLocal(device, ball);
  const limitX = Math.max(device.widthMm / 2 - PHYSICS.radiusMm, 0);
  const limitY = Math.max(device.heightMm / 2 - PHYSICS.radiusMm, 0);
  const clamped = localToWorld(device, {
    x: Math.min(Math.max(p.x, -limitX), limitX),
    y: Math.min(Math.max(p.y, -limitY), limitY),
  });
  return { ...ball, x: clamped.x, y: clamped.y };
};

export const applyImpulse = (ball: Ball, deltaV: Vec): Ball => {
  const v = clampSpeed({ x: ball.vx + deltaV.x, y: ball.vy + deltaV.y });
  return { ...ball, vx: v.x, vy: v.y };
};

export const screenGravity = (
  acceleration: Vec,
  orientationAngleDeg: number,
  invert: boolean,
): Vec => {
  const upright = rotate(
    { x: -acceleration.x, y: -acceleration.y },
    (orientationAngleDeg * Math.PI) / 180,
  );
  const sign = invert ? -1 : 1;
  return { x: sign * upright.x, y: -sign * upright.y };
};

export type PointerSample = { x: number; y: number; t: number };

export const flickVelocity = (samples: readonly PointerSample[], mmPerPx: number): Vec | null => {
  const last = samples.at(-1);
  if (!last) {
    return null;
  }
  const first = samples.find((s) => last.t - s.t <= 100) ?? last;
  const dt = (last.t - first.t) / 1000;
  if (dt <= 0) {
    return null;
  }
  const velocity = {
    x: ((last.x - first.x) / dt) * mmPerPx,
    y: ((last.y - first.y) / dt) * mmPerPx,
  };
  return Math.hypot(velocity.x, velocity.y) < 40 ? null : velocity;
};
