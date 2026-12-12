export type ClockSample = { sentAt: number; receivedAt: number; serverTime: number };

export const CLOCK_SAMPLE_COUNT = 5;

export const estimateClockOffset = (samples: readonly ClockSample[]): number | null => {
  const best = samples
    .toSorted((a, b) => a.receivedAt - a.sentAt - (b.receivedAt - b.sentAt))
    .at(0);
  if (!best) {
    return null;
  }
  return best.serverTime - (best.sentAt + best.receivedAt) / 2;
};
