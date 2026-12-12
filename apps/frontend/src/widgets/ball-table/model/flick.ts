import type { Vec } from "#/shared/lib/vector/index.ts";

export type PointerSample = { x: number; y: number; t: number };

const FLICK_WINDOW_MS = 100;
const MIN_FLICK_SPEED_MM_PER_S = 40;

export const flickVelocity = (samples: readonly PointerSample[], mmPerPx: number): Vec | null => {
  const last = samples.at(-1);
  if (!last) {
    return null;
  }
  const first = samples.find((s) => last.t - s.t <= FLICK_WINDOW_MS) ?? last;
  const dt = (last.t - first.t) / 1000;
  if (dt <= 0) {
    return null;
  }
  const velocity = {
    x: ((last.x - first.x) / dt) * mmPerPx,
    y: ((last.y - first.y) / dt) * mmPerPx,
  };
  return Math.hypot(velocity.x, velocity.y) < MIN_FLICK_SPEED_MM_PER_S ? null : velocity;
};
