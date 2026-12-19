import { RESTART_COUNTDOWN_MS } from "websocket-contract";

export const createCountdown = (now: () => number, onChange: (seconds: number | null) => void) => {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let shown: number | null = null;

  const stop = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const sync = (startAt: number) => {
    stop();
    const remainingMs = startAt - now();
    const seconds =
      remainingMs > 0 ? Math.min(Math.ceil(remainingMs / 1000), RESTART_COUNTDOWN_MS / 1000) : null;
    if (seconds !== shown) {
      shown = seconds;
      onChange(seconds);
    }
    if (remainingMs > 0) {
      timer = setTimeout(
        () => {
          sync(startAt);
        },
        remainingMs % 1000 || 1000,
      );
    }
  };

  return { stop, sync };
};
