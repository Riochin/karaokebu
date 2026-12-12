import { rotate, scale, type Vec } from "#/shared/lib/vector/index.ts";

export type Acceleration = { x: number; y: number };

const DEFAULT_TILT_SCALE_MM = 350;

export const screenGravity = (
  acceleration: Acceleration,
  orientationAngleDeg: number,
  invert = false,
): Vec => {
  const deviceFrame = { x: -acceleration.x, y: -acceleration.y };
  const upright = rotate(deviceFrame, (orientationAngleDeg * Math.PI) / 180);
  const screen = { x: upright.x, y: -upright.y };
  return invert ? scale(screen, -1) : screen;
};

export const worldGravity = (
  screen: Vec,
  deviceRotation: number,
  tiltScale = DEFAULT_TILT_SCALE_MM,
): Vec => scale(rotate(screen, deviceRotation), tiltScale);
