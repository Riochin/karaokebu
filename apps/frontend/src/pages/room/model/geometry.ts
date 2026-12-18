import type { Device, Pose } from "room-protocol";

export type Vec = { x: number; y: number };

export const EDGES = ["top", "right", "bottom", "left"] as const;

export type Edge = (typeof EDGES)[number];

export type Opening = { edge: Edge; from: number; to: number; neighborId: string };

export type PoseUpdate = { id: string; pose: Pose };

export type Bounds = { minX: number; minY: number; maxX: number; maxY: number };

export const add = (a: Vec, b: Vec): Vec => ({ x: a.x + b.x, y: a.y + b.y });

export const scale = (a: Vec, k: number): Vec => ({ x: a.x * k, y: a.y * k });

export const rotate = (a: Vec, angle: number): Vec => {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { x: a.x * cos - a.y * sin, y: a.x * sin + a.y * cos };
};

export const EDGE_AXES: Record<Edge, { normal: "x" | "y"; tangent: "x" | "y"; sign: 1 | -1 }> = {
  bottom: { normal: "y", sign: 1, tangent: "x" },
  left: { normal: "x", sign: -1, tangent: "y" },
  right: { normal: "x", sign: 1, tangent: "y" },
  top: { normal: "y", sign: -1, tangent: "x" },
};

export const halfExtent = (device: Device, axis: "x" | "y") =>
  axis === "x" ? device.widthMm / 2 : device.heightMm / 2;

export const worldToLocal = (device: Device, point: Vec): Vec =>
  rotate({ x: point.x - device.pose.x, y: point.y - device.pose.y }, -device.pose.rotation);

export const localToWorld = (device: Device, point: Vec): Vec =>
  add(rotate(point, device.pose.rotation), device.pose);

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

export const findOpenings = (self: Device, others: readonly Device[]): Opening[] =>
  others
    .filter((other) => other.id !== self.id)
    .flatMap((other) => {
      const otherCenter = worldToLocal(self, other.pose);
      const otherCorners = corners(other).map((p) => worldToLocal(self, p));
      return EDGES.flatMap((edge): Opening[] => {
        const { normal, tangent, sign } = EDGE_AXES[edge];
        const boundary = sign * halfExtent(self, normal);
        if (sign * otherCenter[normal] <= sign * boundary) {
          return [];
        }
        const onBoundary = otherCorners.filter((p) => Math.abs(p[normal] - boundary) <= 15);
        if (onBoundary.length < 2) {
          return [];
        }
        const limit = halfExtent(self, tangent);
        const along = onBoundary.map((p) => p[tangent]);
        const from = Math.max(Math.min(...along), -limit);
        const to = Math.min(Math.max(...along), limit);
        return to > from ? [{ edge, from, neighborId: other.id, to }] : [];
      });
    });

export const boundsOf = (devices: readonly Device[], padding: number): Bounds => {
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

export const rotateQuarter = (pose: Pose, direction: 1 | -1): Pose => {
  const turns = Math.round(pose.rotation / (Math.PI / 2)) + direction;
  return { ...pose, rotation: (((turns % 4) + 4) % 4) * (Math.PI / 2) };
};

export const KEYBOARD_STEP_MM = { fine: 1, normal: 5 };

export const poseForKey = (
  pose: Pose,
  { key, shiftKey }: { key: string; shiftKey: boolean },
): { pose: Pose; action: "Moved" | "Rotated" } | null => {
  if (key.toLowerCase() === "r") {
    return { action: "Rotated", pose: rotateQuarter(pose, shiftKey ? -1 : 1) };
  }
  const step = shiftKey ? KEYBOARD_STEP_MM.fine : KEYBOARD_STEP_MM.normal;
  const deltas: Partial<Record<string, [number, number]>> = {
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
  };
  const delta = deltas[key];
  return delta
    ? {
        action: "Moved",
        pose: { ...pose, x: pose.x + delta[0] * step, y: pose.y + delta[1] * step },
      }
    : null;
};

export const rotationDegrees = (pose: Pose) => Math.round((pose.rotation * 180) / Math.PI);

export const describePose = (pose: Pose) =>
  `x ${Math.round(pose.x)} mm, y ${Math.round(pose.y)} mm, rotated ${rotationDegrees(pose)}°`;
