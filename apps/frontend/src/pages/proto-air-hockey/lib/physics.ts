import {
  along,
  across,
  fromAxis,
  sampleSdf,
  sdfNormal,
  type Rink,
} from "#/pages/proto-air-hockey/lib/rink.ts";
import {
  goalPause,
  malletRadius,
  puckRadius,
  sides,
  type Body,
  type GameState,
  type Mallet,
  type Side,
  type Vec,
} from "#/pages/proto-air-hockey/model/game.ts";

const stepMs = 2;
const maxCatchUp = 100;
const maxPuckSpeed = 1.6;
const playerSpeed = 3;
const cpuSpeed = 0.75;
const restitution = 0.9;
const glideMs = 8000;
const cpuSwayRate = 0.0013;
const cpuSwayWidth = 120;

const opponent = (side: Side): Side => (side === "blue" ? "red" : "blue");

const restingMallet = (point: Vec): Mallet => ({
  ...point,
  targetX: point.x,
  targetY: point.y,
  vx: 0,
  vy: 0,
});

export const createGame = (
  rink: Rink,
  time: number,
  carry: Pick<GameState, "cpu" | "score"> | null,
): GameState => ({
  cpu: carry?.cpu ?? { blue: false, red: true },
  lastScorer: null,
  mallets: { blue: restingMallet(rink.home.blue), red: restingMallet(rink.home.red) },
  phase: "playing",
  phaseAt: time,
  puck: { ...rink.serve.blue, vx: 0, vy: 0 },
  score: carry?.score ?? { blue: 0, red: 0 },
  time,
});

const pushOutOfWalls = (rink: Rink, body: Vec, radius: number) => {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const distance = sampleSdf(rink, body);
    if (distance >= radius) {
      return;
    }
    const normal = sdfNormal(rink, body);
    body.x += normal.x * (radius - distance);
    body.y += normal.y * (radius - distance);
  }
};

const clampToHalf = (rink: Rink, side: Side, point: Vec) => {
  const limit = side === "blue" ? rink.mid - malletRadius : rink.mid + malletRadius;
  const value = along(rink.axis, point);
  const clamped = side === "blue" ? Math.min(value, limit) : Math.max(value, limit);
  return fromAxis(rink.axis, clamped, across(rink.axis, point));
};

const constrainMallet = (rink: Rink, side: Side, point: Vec) => {
  const result = clampToHalf(rink, side, point);
  pushOutOfWalls(rink, result, malletRadius);
  return clampToHalf(rink, side, result);
};

export type Match = { rink: Rink; state: GameState };

export const steerMallet = ({ rink, state }: Match, side: Side, point: Vec) => {
  const mallet = state.mallets[side];
  const target = constrainMallet(rink, side, point);
  mallet.targetX = target.x;
  mallet.targetY = target.y;
};

const unit = (from: Vec, to: Vec): Vec => {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
};

const cpuTarget = (state: GameState, rink: Rink, side: Side): Vec => {
  const { puck } = state;
  const mallet = state.mallets[side];
  const ownGoal = rink.goals[side].center;
  const inOwnHalf = along(rink.axis, puck) < rink.mid === (side === "blue");
  if (state.phase === "playing" && inOwnHalf) {
    const lead = { x: puck.x + puck.vx * 40, y: puck.y + puck.vy * 40 };
    const target = rink.goals[opponent(side)];
    const sway = Math.sin(state.time * cpuSwayRate + (side === "blue" ? 0 : 2)) * cpuSwayWidth;
    const aim = unit(
      lead,
      fromAxis(rink.axis, target.line, across(rink.axis, target.center) + sway),
    );
    const contact = puckRadius + malletRadius;
    const behind = { x: lead.x - aim.x * contact, y: lead.y - aim.y * contact };
    const lined = Math.hypot(mallet.x - behind.x, mallet.y - behind.y) < contact * 0.5;
    return lined ? { x: lead.x + aim.x * 30, y: lead.y + aim.y * 30 } : behind;
  }
  const guard = unit(ownGoal, puck);
  return { x: ownGoal.x + guard.x * 40, y: ownGoal.y + guard.y * 40 };
};

const moveMallet = (state: GameState, rink: Rink, side: Side) => {
  const mallet = state.mallets[side];
  if (state.cpu[side]) {
    steerMallet({ rink, state }, side, cpuTarget(state, rink, side));
  }
  const dx = mallet.targetX - mallet.x;
  const dy = mallet.targetY - mallet.y;
  const distance = Math.hypot(dx, dy);
  const reach = (state.cpu[side] ? cpuSpeed : playerSpeed) * stepMs;
  const ratio = distance > reach ? reach / distance : 1;
  const next = constrainMallet(rink, side, {
    x: mallet.x + dx * ratio,
    y: mallet.y + dy * ratio,
  });
  mallet.vx = (next.x - mallet.x) / stepMs;
  mallet.vy = (next.y - mallet.y) / stepMs;
  mallet.x = next.x;
  mallet.y = next.y;
};

const bounceOff = (puck: Body, normal: Vec, surface: Vec) => {
  const relative = (puck.vx - surface.x) * normal.x + (puck.vy - surface.y) * normal.y;
  if (relative < 0) {
    puck.vx -= (1 + restitution) * relative * normal.x;
    puck.vy -= (1 + restitution) * relative * normal.y;
  }
};

type Obstacle = Vec & { radius: number; vx: number; vy: number };

const collideCircle = (puck: Body, obstacle: Obstacle) => {
  const dx = puck.x - obstacle.x;
  const dy = puck.y - obstacle.y;
  const distance = Math.hypot(dx, dy);
  const reach = obstacle.radius + puckRadius;
  if (distance >= reach || distance === 0) {
    return;
  }
  const normal = { x: dx / distance, y: dy / distance };
  puck.x = obstacle.x + normal.x * reach;
  puck.y = obstacle.y + normal.y * reach;
  bounceOff(puck, normal, { x: obstacle.vx, y: obstacle.vy });
};

const goalMouth = (rink: Rink, puck: Vec) =>
  sides.find((side) => {
    const goal = rink.goals[side];
    const depth = (along(rink.axis, puck) - goal.line) * goal.outward;
    const offset = across(rink.axis, puck);
    return depth > -puckRadius - 2 && offset > goal.from && offset < goal.to;
  });

const collideWalls = (rink: Rink, puck: Body) => {
  const mouth = goalMouth(rink, puck);
  if (mouth) {
    const goal = rink.goals[mouth];
    for (const post of [goal.from, goal.to]) {
      collideCircle(puck, { ...fromAxis(rink.axis, goal.line, post), radius: 0, vx: 0, vy: 0 });
    }
    return;
  }
  const distance = sampleSdf(rink, puck);
  if (distance >= puckRadius) {
    return;
  }
  const normal = sdfNormal(rink, puck);
  puck.x += normal.x * (puckRadius - distance);
  puck.y += normal.y * (puckRadius - distance);
  bounceOff(puck, normal, { x: 0, y: 0 });
};

const checkGoal = (state: GameState, rink: Rink) => {
  for (const side of sides) {
    const goal = rink.goals[side];
    const depth = (along(rink.axis, state.puck) - goal.line) * goal.outward;
    if (depth > puckRadius) {
      const scorer = opponent(side);
      state.score[scorer] += 1;
      state.lastScorer = scorer;
      state.phase = "scored";
      state.phaseAt = state.time;
      state.puck.vx = 0;
      state.puck.vy = 0;
      return;
    }
  }
};

const movePuck = (state: GameState, rink: Rink) => {
  const { puck } = state;
  const glide = Math.exp(-stepMs / glideMs);
  puck.vx *= glide;
  puck.vy *= glide;
  const speed = Math.hypot(puck.vx, puck.vy);
  if (speed > maxPuckSpeed) {
    puck.vx = (puck.vx / speed) * maxPuckSpeed;
    puck.vy = (puck.vy / speed) * maxPuckSpeed;
  }
  puck.x += puck.vx * stepMs;
  puck.y += puck.vy * stepMs;
  for (const side of sides) {
    const mallet = state.mallets[side];
    collideCircle(puck, { ...mallet, radius: malletRadius });
  }
  collideWalls(rink, puck);
  checkGoal(state, rink);
};

const serve = (state: GameState, rink: Rink) => {
  const receiver = state.lastScorer ? opponent(state.lastScorer) : "blue";
  state.puck = { ...rink.serve[receiver], vx: 0, vy: 0 };
  state.phase = "playing";
  state.phaseAt = state.time;
};

export const stepGame = (state: GameState, rink: Rink, now: number) => {
  if (now - state.time > maxCatchUp) {
    state.time = now - maxCatchUp;
  }
  while (state.time + stepMs <= now) {
    state.time += stepMs;
    for (const side of sides) {
      moveMallet(state, rink, side);
    }
    if (state.phase === "playing") {
      movePuck(state, rink);
    } else if (state.time - state.phaseAt >= goalPause) {
      serve(state, rink);
    }
  }
};
