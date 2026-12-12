import { useMemo, useSyncExternalStore } from "react";

export type ViewportSize = { width: number; height: number };

const subscribe = (onChange: () => void) => {
  window.addEventListener("resize", onChange);
  return () => {
    window.removeEventListener("resize", onChange);
  };
};

export const useViewportSize = (): ViewportSize | null => {
  const snapshot = useSyncExternalStore(
    subscribe,
    () => `${window.innerWidth}x${window.innerHeight}`,
    () => null,
  );
  return useMemo(() => {
    if (snapshot === null) {
      return null;
    }
    const [width = 0, height = 0] = snapshot.split("x").map(Number);
    return { height, width };
  }, [snapshot]);
};
