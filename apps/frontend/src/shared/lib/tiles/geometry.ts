import { deviceSpecs } from "#/shared/lib/tiles/devices.ts";

import type { PlacedDevice, Rect } from "#/shared/lib/tiles/types.ts";

export const bodyRect = (device: PlacedDevice): Rect => {
  const spec = deviceSpecs[device.kind];
  return device.rotated
    ? { height: spec.bodyWidth, width: spec.bodyHeight, x: device.x, y: device.y }
    : { height: spec.bodyHeight, width: spec.bodyWidth, x: device.x, y: device.y };
};

export const screenRect = (device: PlacedDevice): Rect => {
  const spec = deviceSpecs[device.kind];
  const body = bodyRect(device);
  const width = device.rotated ? spec.screenHeight : spec.screenWidth;
  const height = device.rotated ? spec.screenWidth : spec.screenHeight;
  return {
    height,
    width,
    x: body.x + (body.width - width) / 2,
    y: body.y + (body.height - height) / 2,
  };
};

export const unionBounds = (rects: Rect[]): Rect => {
  if (rects.length === 0) {
    return { height: 0, width: 0, x: 0, y: 0 };
  }
  const left = Math.min(...rects.map((rect) => rect.x));
  const top = Math.min(...rects.map((rect) => rect.y));
  const right = Math.max(...rects.map((rect) => rect.x + rect.width));
  const bottom = Math.max(...rects.map((rect) => rect.y + rect.height));
  return { height: bottom - top, width: right - left, x: left, y: top };
};
