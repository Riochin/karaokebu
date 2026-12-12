import {
  EDGE_AXES,
  halfExtent,
  localToWorld,
  toLocalDirection,
  toWorldDirection,
  worldToLocal,
  type Edge,
  type Opening,
} from "#/entities/device/index.ts";
import { add, length, scale, type Vec } from "#/shared/lib/vector/index.ts";

import type { Ball, Device } from "room-protocol";

export const BALL_RADIUS_MM = 7;

const MAX_SPEED_MM_PER_S = 2500;
const MAX_SUBSTEP_S = 1 / 120;

type PhysicsParams = {
  radius: number;
  restitution: number;
  damping: number;
};

const DEFAULT_PHYSICS: PhysicsParams = {
  damping: 0.35,
  radius: BALL_RADIUS_MM,
  restitution: 0.55,
};

export type StepInput = {
  ball: Ball;
  device: Device;
  openings: readonly Opening[];
  gravity: Vec;
  dt: number;
  params?: PhysicsParams;
};

export type StepResult = {
  ball: Ball;
  exit: { neighborId: string; edge: Edge } | null;
  bounced: boolean;
};

type LocalState = { p: Vec; v: Vec };

const clampSpeed = (v: Vec): Vec => {
  const speed = length(v);
  return speed > MAX_SPEED_MM_PER_S ? scale(v, MAX_SPEED_MM_PER_S / speed) : v;
};

const openingAt = (openings: readonly Opening[], edge: Edge, position: number) =>
  openings.find((o) => o.edge === edge && o.from <= position && position <= o.to);

const resolveEdges = ({
  state,
  device,
  openings,
  params,
}: {
  state: LocalState;
  device: Device;
  openings: readonly Opening[];
  params: PhysicsParams;
}) => {
  const p = { ...state.p };
  const v = { ...state.v };
  let bounced = false;
  for (const edge of ["top", "right", "bottom", "left"] as const) {
    const { normal, tangent, sign } = EDGE_AXES[edge];
    const boundary = halfExtent(device, normal);
    const opening = openingAt(openings, edge, p[tangent]);
    if (opening && sign * p[normal] > boundary) {
      return { bounced, exit: { edge, neighborId: opening.neighborId }, p, v };
    }
    if (!opening && sign * p[normal] + params.radius > boundary) {
      p[normal] = sign * (boundary - params.radius);
      if (sign * v[normal] > 0) {
        v[normal] = -v[normal] * params.restitution;
        bounced = true;
      }
    }
  }
  return { bounced, exit: null, p, v };
};

export const stepBall = ({
  ball,
  device,
  openings,
  gravity,
  dt,
  params = DEFAULT_PHYSICS,
}: StepInput): StepResult => {
  const localGravity = toLocalDirection(device, gravity);
  let state: LocalState = {
    p: worldToLocal(device, ball),
    v: toLocalDirection(device, { x: ball.vx, y: ball.vy }),
  };
  let bounced = false;
  let exit: StepResult["exit"] = null;
  const substeps = Math.max(1, Math.ceil(dt / MAX_SUBSTEP_S));
  const h = dt / substeps;
  for (let i = 0; i < substeps && !exit; i++) {
    const accelerated = add(state.v, scale(localGravity, h));
    const v = clampSpeed(scale(accelerated, Math.exp(-params.damping * h)));
    const resolved = resolveEdges({
      device,
      openings,
      params,
      state: { p: add(state.p, scale(v, h)), v },
    });
    state = resolved;
    bounced ||= resolved.bounced;
    ({ exit } = resolved);
  }
  const position = localToWorld(device, state.p);
  const velocity = toWorldDirection(device, state.v);
  return { ball: { vx: velocity.x, vy: velocity.y, x: position.x, y: position.y }, bounced, exit };
};

export const clampIntoDevice = (
  ball: Ball,
  device: Device,
  radius: number = BALL_RADIUS_MM,
): Ball => {
  const p = worldToLocal(device, ball);
  const limitX = Math.max(device.widthMm / 2 - radius, 0);
  const limitY = Math.max(device.heightMm / 2 - radius, 0);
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
