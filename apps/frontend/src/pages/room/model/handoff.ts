import type { Ball, Handoff } from "room-protocol";

export const RESEND_INTERVAL_MS = 300;

type OutgoingHandoff = {
  to: string;
  handoff: Handoff;
  lastSentAt: number;
};

export type HandoffState = {
  lastSeq: number;
  outgoing: OutgoingHandoff | null;
};

export type HandoffMessage = { to: string; handoff: Handoff };

export type AckMessage = { to: string; seq: number };

export const observeSeq = (state: HandoffState, seq: number): HandoffState => {
  const lastSeq = Math.max(state.lastSeq, seq);
  const outgoing = state.outgoing && state.outgoing.handoff.seq <= seq ? null : state.outgoing;
  return { lastSeq, outgoing };
};

export const beginHandoff = (
  state: HandoffState,
  {
    to,
    ball,
    serverNow,
    localNow,
  }: { to: string; ball: Ball; serverNow: number; localNow: number },
): { state: HandoffState; message: HandoffMessage } => {
  const handoff: Handoff = { ball, sentAt: serverNow, seq: state.lastSeq + 1 };
  return {
    message: { handoff, to },
    state: { lastSeq: handoff.seq, outgoing: { handoff, lastSentAt: localNow, to } },
  };
};

export const receiveHandoff = (
  state: HandoffState,
  { from, handoff }: { from: string; handoff: Handoff },
): { state: HandoffState; ack: AckMessage; accepted: Handoff | null } => {
  const ack = { seq: handoff.seq, to: from };
  if (handoff.seq <= state.lastSeq) {
    return { accepted: null, ack, state };
  }
  return { accepted: handoff, ack, state: { lastSeq: handoff.seq, outgoing: null } };
};

export const receiveAck = (
  state: HandoffState,
  { from, seq }: { from: string; seq: number },
): HandoffState =>
  state.outgoing?.to === from && state.outgoing.handoff.seq === seq
    ? { ...state, outgoing: null }
    : state;

export type TickResult = {
  state: HandoffState;
  resend: HandoffMessage | null;
  reclaimed: Ball | null;
};

export const tickHandoff = (
  state: HandoffState,
  { localNow, isPresent }: { localNow: number; isPresent: (deviceId: string) => boolean },
): TickResult => {
  const { outgoing } = state;
  if (!outgoing) {
    return { reclaimed: null, resend: null, state };
  }
  if (!isPresent(outgoing.to)) {
    return { reclaimed: outgoing.handoff.ball, resend: null, state: { ...state, outgoing: null } };
  }
  if (localNow - outgoing.lastSentAt < RESEND_INTERVAL_MS) {
    return { reclaimed: null, resend: null, state };
  }
  return {
    reclaimed: null,
    resend: { handoff: outgoing.handoff, to: outgoing.to },
    state: { ...state, outgoing: { ...outgoing, lastSentAt: localNow } },
  };
};

export const extrapolateBall = (ball: Ball, delayMs: number): Ball => {
  const seconds = Math.min(Math.max(delayMs, 0), 1000) / 1000;
  return { ...ball, x: ball.x + ball.vx * seconds, y: ball.y + ball.vy * seconds };
};

export type ClockSample = { sentAt: number; receivedAt: number; serverTime: number };

export const estimateClockOffset = (samples: readonly ClockSample[]): number | null => {
  const best = samples
    .toSorted((a, b) => a.receivedAt - a.sentAt - (b.receivedAt - b.sentAt))
    .at(0);
  return best ? best.serverTime - (best.sentAt + best.receivedAt) / 2 : null;
};
