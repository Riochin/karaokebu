export type Side = "blue" | "red";

export const sides: Side[] = ["blue", "red"];

export type Vec = { x: number; y: number };

export type Body = Vec & { vx: number; vy: number };

export type Mallet = Body & { targetX: number; targetY: number };

export type GameState = {
  cpu: Record<Side, boolean>;
  lastScorer: Side | null;
  mallets: Record<Side, Mallet>;
  phase: "playing" | "scored";
  phaseAt: number;
  puck: Body;
  score: Record<Side, number>;
  time: number;
};

export const puckRadius = 9;
export const malletRadius = 13;
export const goalPause = 1400;
