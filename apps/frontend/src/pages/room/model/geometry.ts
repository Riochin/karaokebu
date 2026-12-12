import { add, rotate, sub, type Vec } from "#/shared/lib/vector/index.ts";

import type { Device } from "room-protocol";

export type Edge = "top" | "right" | "bottom" | "left";

export type Opening = { edge: Edge; from: number; to: number; neighborId: string };

type EdgeAxis = { normal: "x" | "y"; tangent: "x" | "y"; sign: 1 | -1 };

export const EDGE_AXES: Record<Edge, EdgeAxis> = {
  bottom: { normal: "y", sign: 1, tangent: "x" },
  left: { normal: "x", sign: -1, tangent: "y" },
  right: { normal: "x", sign: 1, tangent: "y" },
  top: { normal: "y", sign: -1, tangent: "x" },
};

const EDGES: readonly Edge[] = ["top", "right", "bottom", "left"];

const DEFAULT_ADJACENCY_TOLERANCE_MM = 15;

export const halfExtent = (device: Device, axis: "x" | "y") =>
  axis === "x" ? device.widthMm / 2 : device.heightMm / 2;

export const worldToLocal = (device: Device, point: Vec): Vec =>
  rotate(sub(point, device.pose), -device.pose.rotation);

export const localToWorld = (device: Device, point: Vec): Vec =>
  add(rotate(point, device.pose.rotation), device.pose);

export const toLocalDirection = (device: Device, direction: Vec): Vec =>
  rotate(direction, -device.pose.rotation);

export const toWorldDirection = (device: Device, direction: Vec): Vec =>
  rotate(direction, device.pose.rotation);

const edgeSegment = (device: Device, edge: Edge): [Vec, Vec] => {
  const { normal, sign } = EDGE_AXES[edge];
  const hw = device.widthMm / 2;
  const hh = device.heightMm / 2;
  const [a, b]: [Vec, Vec] =
    normal === "x"
      ? [
          { x: sign * hw, y: -hh },
          { x: sign * hw, y: hh },
        ]
      : [
          { x: -hw, y: sign * hh },
          { x: hw, y: sign * hh },
        ];
  return [localToWorld(device, a), localToWorld(device, b)];
};

const isNearBoundary = (
  point: Vec,
  axis: EdgeAxis,
  line: { boundary: number; tolerance: number },
) => Math.abs(point[axis.normal] - line.boundary) <= line.tolerance;

const openingsWith = (self: Device, other: Device, tolerance: number): Opening[] => {
  const otherCenter = worldToLocal(self, other.pose);
  return EDGES.flatMap((edge): Opening[] => {
    const axis = EDGE_AXES[edge];
    const { normal, tangent, sign } = axis;
    const boundary = sign * halfExtent(self, normal);
    if (sign * otherCenter[normal] <= sign * boundary) {
      return [];
    }
    const line = { boundary, tolerance };
    return EDGES.flatMap((otherEdge): Opening[] => {
      const [a, b] = edgeSegment(other, otherEdge);
      const p = worldToLocal(self, a);
      const q = worldToLocal(self, b);
      if (!isNearBoundary(p, axis, line) || !isNearBoundary(q, axis, line)) {
        return [];
      }
      const limit = halfExtent(self, tangent);
      const from = Math.max(Math.min(p[tangent], q[tangent]), -limit);
      const to = Math.min(Math.max(p[tangent], q[tangent]), limit);
      return to > from ? [{ edge, from, neighborId: other.id, to }] : [];
    });
  });
};

export const findOpenings = (
  self: Device,
  others: readonly Device[],
  tolerance = DEFAULT_ADJACENCY_TOLERANCE_MM,
): Opening[] =>
  others.filter((other) => other.id !== self.id).flatMap((o) => openingsWith(self, o, tolerance));
