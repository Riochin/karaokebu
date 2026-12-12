import { localToWorld } from "#/entities/device/index.ts";

import type { Device, Pose } from "room-protocol";

export type Bounds = { minX: number; minY: number; maxX: number; maxY: number };

export type PoseUpdate = { id: string; pose: Pose };

const corners = (device: Device) => {
  const hw = device.widthMm / 2;
  const hh = device.heightMm / 2;
  return [
    { x: -hw, y: -hh },
    { x: hw, y: -hh },
    { x: hw, y: hh },
    { x: -hw, y: hh },
  ].map((p) => localToWorld(device, p));
};

export const boundsOf = (devices: readonly Device[], padding = 0): Bounds => {
  const points = devices.flatMap((device) => corners(device));
  if (points.length === 0) {
    return { maxX: padding, maxY: padding, minX: -padding, minY: -padding };
  }
  return {
    maxX: Math.max(...points.map((p) => p.x)) + padding,
    maxY: Math.max(...points.map((p) => p.y)) + padding,
    minX: Math.min(...points.map((p) => p.x)) - padding,
    minY: Math.min(...points.map((p) => p.y)) - padding,
  };
};

export const arrangeInRow = (devices: readonly Device[]): PoseUpdate[] => {
  let cursor = 0;
  return devices.map((device) => {
    const x = cursor + device.widthMm / 2;
    cursor += device.widthMm;
    return { id: device.id, pose: { rotation: 0, x, y: 0 } };
  });
};

const QUARTER = Math.PI / 2;

export const rotateQuarter = (pose: Pose, direction: 1 | -1): Pose => {
  const turns = Math.round(pose.rotation / QUARTER) + direction;
  return { ...pose, rotation: (((turns % 4) + 4) % 4) * QUARTER };
};

export const rotationDegrees = (pose: Pose) => Math.round((pose.rotation * 180) / Math.PI);
