export type Summary = {
  avg: number;
  p95: number;
  max: number;
};

export const summarize = (values: number[]): Summary => {
  if (values.length === 0) {
    return { avg: 0, max: 0, p95: 0 };
  }
  const sorted = values.toSorted((a, b) => a - b);
  const sum = sorted.reduce((acc, value) => acc + value, 0);
  const p95Index = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
  return {
    avg: sum / sorted.length,
    max: sorted.at(-1) ?? 0,
    p95: sorted[p95Index] ?? 0,
  };
};

export const formatMs = (value: number) => `${value.toFixed(2)} ms`;
