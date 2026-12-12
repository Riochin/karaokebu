import { useEffect, useState } from "react";

import { useClientValue } from "#/shared/lib/browser/use-client-value.ts";

export type WakeLockStatus = "unsupported" | "idle" | "active" | "error";

const warn = (error: unknown) => {
  console.warn("Screen Wake Lock request failed", error);
};

export const useWakeLock = (enabled: boolean): WakeLockStatus => {
  const supported = useClientValue(() => "wakeLock" in navigator, true);
  const [status, setStatus] = useState<WakeLockStatus>("idle");

  useEffect(() => {
    if (!enabled || !supported) {
      return () => {};
    }
    let sentinel: WakeLockSentinel | null = null;
    let cancelled = false;
    const acquire = async () => {
      if (document.visibilityState !== "visible" || (sentinel && !sentinel.released)) {
        return;
      }
      try {
        const lock = await navigator.wakeLock.request("screen");
        if (cancelled) {
          await lock.release();
          return;
        }
        sentinel = lock;
        setStatus("active");
        lock.addEventListener("release", () => {
          setStatus("idle");
        });
      } catch (error) {
        warn(error);
        setStatus("error");
      }
    };
    const onVisibilityChange = () => {
      acquire().catch(warn);
    };
    acquire().catch(warn);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibilityChange);
      sentinel?.release().catch(warn);
    };
  }, [enabled, supported]);

  if (!supported) {
    return "unsupported";
  }
  return enabled ? status : "idle";
};
