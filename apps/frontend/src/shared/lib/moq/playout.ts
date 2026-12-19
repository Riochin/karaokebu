import type { StreamFrame } from "#/shared/lib/moq/stream-frame.ts";

export const PLAYOUT = { decodeLeadMs: 100, maxDecoded: 6, maxPending: 240 } as const;

export const insertPending = (
  pending: readonly StreamFrame[],
  frame: StreamFrame,
  { playoutTime, submittedUntil }: { playoutTime: number; submittedUntil: number },
): { pending: StreamFrame[]; dropped: boolean } => {
  if (frame.capturedAt <= submittedUntil || frame.capturedAt < playoutTime) {
    return { dropped: true, pending: [...pending] };
  }
  const index = pending.findLastIndex((p) => p.capturedAt <= frame.capturedAt);
  if (index !== -1 && pending[index]?.capturedAt === frame.capturedAt) {
    return { dropped: false, pending: [...pending] };
  }
  const inserted = [...pending.slice(0, index + 1), frame, ...pending.slice(index + 1)];
  const overflow = Math.max(0, inserted.length - PLAYOUT.maxPending);
  return { dropped: overflow > 0, pending: inserted.slice(overflow) };
};

export const takeDecodable = (
  pending: readonly StreamFrame[],
  {
    playoutTime,
    waitingForKey,
    room,
  }: { playoutTime: number; waitingForKey: boolean; room: number },
): { submit: StreamFrame[]; pending: StreamFrame[]; waitingForKey: boolean } => {
  const due = pending.findLastIndex((p) => p.capturedAt <= playoutTime + PLAYOUT.decodeLeadMs) + 1;
  const keyIndex = waitingForKey ? pending.slice(0, due).findLastIndex((p) => p.setup) : 0;
  if (keyIndex < 0) {
    return { pending: pending.slice(due), submit: [], waitingForKey };
  }
  const end = Math.min(due, keyIndex + Math.max(0, room));
  return {
    pending: pending.slice(end),
    submit: pending.slice(keyIndex, end),
    waitingForKey: waitingForKey && end === keyIndex,
  };
};

export const selectShown = (
  timestamps: readonly number[],
  playoutTime: number,
): { stale: number; shown: boolean } => {
  const next = timestamps.findLastIndex((t, i) => i > 0 && t <= playoutTime);
  const stale = Math.max(0, next);
  return { shown: stale < timestamps.length && timestamps[stale] <= playoutTime, stale };
};
