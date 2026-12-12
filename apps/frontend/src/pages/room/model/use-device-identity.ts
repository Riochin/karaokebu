import { useClientValue } from "#/shared/lib/browser/index.ts";

const STORAGE_KEY = "karaokebu:device-id";

export type DeviceIdentity = { id: string; label: string };

const platformName = () => {
  const ua = navigator.userAgent;
  if (ua.includes("iPhone") || ua.includes("iPod")) {
    return "iPhone";
  }
  if (ua.includes("iPad") || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1)) {
    return "iPad";
  }
  if (ua.includes("Android")) {
    return "Android";
  }
  return "PC";
};

const readOrCreateDeviceId = () => {
  const stored = window.sessionStorage.getItem(STORAGE_KEY);
  if (stored) {
    return stored;
  }
  const id = crypto.randomUUID();
  window.sessionStorage.setItem(STORAGE_KEY, id);
  return id;
};

export const useDeviceIdentity = (): DeviceIdentity | null => {
  const id = useClientValue(readOrCreateDeviceId, null);
  const platform = useClientValue(platformName, null);
  return id && platform ? { id, label: `${platform} ${id.slice(0, 4).toUpperCase()}` } : null;
};
