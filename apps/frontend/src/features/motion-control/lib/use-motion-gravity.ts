import { useCallback, useEffect, useEffectEvent, useState } from "react";

import { screenGravity } from "#/features/motion-control/model/gravity.ts";
import { useClientValue } from "#/shared/lib/browser/index.ts";

import type { Vec } from "#/shared/lib/vector/index.ts";

export type MotionPermission = "checking" | "unsupported" | "prompt" | "granted" | "denied";

type MotionEventConstructor = typeof DeviceMotionEvent & {
  requestPermission?: () => Promise<"granted" | "denied">;
};

const motionEventConstructor = (): MotionEventConstructor | null =>
  typeof DeviceMotionEvent === "undefined" ? null : DeviceMotionEvent;

const orientationAngle = () => ("orientation" in screen ? screen.orientation.angle : 0);

const initialPermission = (): MotionPermission => {
  const ctor = motionEventConstructor();
  if (!ctor || !window.isSecureContext) {
    return "unsupported";
  }
  return typeof ctor.requestPermission === "function" ? "prompt" : "granted";
};

export const useMotionGravity = ({
  enabled,
  invert,
  onGravity,
}: {
  enabled: boolean;
  invert: boolean;
  onGravity: (gravity: Vec | null) => void;
}) => {
  const detected = useClientValue(initialPermission, "checking");
  const [requested, setRequested] = useState<MotionPermission | null>(null);
  const permission = requested ?? detected;
  const emit = useEffectEvent(onGravity);

  const requestPermission = useCallback(() => {
    const request = motionEventConstructor()?.requestPermission;
    if (!request) {
      return;
    }
    request().then(setRequested, (error: unknown) => {
      console.warn("DeviceMotionEvent.requestPermission failed", error);
      setRequested("denied");
    });
  }, []);

  useEffect(() => {
    if (!enabled || permission !== "granted") {
      emit(null);
      return () => {};
    }
    const handle = (event: DeviceMotionEvent) => {
      const acceleration = event.accelerationIncludingGravity;
      if (!acceleration || acceleration.x === null || acceleration.y === null) {
        return;
      }
      emit(screenGravity({ x: acceleration.x, y: acceleration.y }, orientationAngle(), invert));
    };
    window.addEventListener("devicemotion", handle);
    return () => {
      window.removeEventListener("devicemotion", handle);
      emit(null);
    };
  }, [enabled, invert, permission]);

  return { permission, requestPermission };
};
