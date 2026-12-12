import { useCallback, useMemo, useSyncExternalStore } from "react";

const CHANGE_EVENT = "karaokebu:storage";

const subscribe = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
};

const parseJson = (raw: string): unknown => {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
};

export const useStoredState = <T>(
  key: string,
  fallback: T,
  parse: (raw: unknown) => T | undefined,
) => {
  const raw = useSyncExternalStore(
    subscribe,
    () => window.localStorage.getItem(key),
    () => null,
  );
  const value = useMemo(
    () => (raw === null ? fallback : (parse(parseJson(raw)) ?? fallback)),
    [raw, fallback, parse],
  );
  const update = useCallback(
    (next: T) => {
      window.localStorage.setItem(key, JSON.stringify(next));
      window.dispatchEvent(new Event(CHANGE_EVENT));
    },
    [key],
  );
  return [value, update] as const;
};
