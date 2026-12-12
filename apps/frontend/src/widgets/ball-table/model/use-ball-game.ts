import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";

import { parsePose, type Pose, type RoomDevice } from "room-protocol";

import { createGameSession, type GameSession } from "#/widgets/ball-table/model/game-session.ts";

import type { ConnectionStatus } from "#/features/room-connection/index.ts";
import type { Vec } from "#/shared/lib/vector/index.ts";

const ORIGIN: Pose = { rotation: 0, x: 0, y: 0 };

const poseKey = (url: string, deviceId: string) => `karaokebu:pose:${deviceId}:${url}`;

const readPose = (key: string) => {
  const raw = window.sessionStorage.getItem(key);
  return (raw === null ? undefined : parsePose(raw)) ?? ORIGIN;
};

export type BallGameOptions = {
  url: string | null;
  deviceId: string | null;
  label: string;
  widthMm: number;
  heightMm: number;
  mmPerPx: number;
  reducedMotion: boolean;
};

export const useBallGame = ({
  url,
  deviceId,
  label,
  widthMm,
  heightMm,
  mmPerPx,
  reducedMotion,
}: BallGameOptions) => {
  const sessionRef = useRef<GameSession | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const detachRef = useRef<(() => void) | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const [devices, setDevices] = useState<RoomDevice[]>([]);
  const [holding, setHolding] = useState(false);
  const currentDevice = useEffectEvent(() => ({ heightMm, label, widthMm }));
  const currentView = useEffectEvent(() => ({ mmPerPx, reducedMotion }));

  useEffect(() => {
    if (!url || !deviceId) {
      return () => {};
    }
    const key = poseKey(url, deviceId);
    const onRoom = (next: RoomDevice[]) => {
      setDevices(next);
      const mine = next.find((device) => device.id === deviceId);
      if (mine) {
        window.sessionStorage.setItem(key, JSON.stringify(mine.pose));
      }
    };
    const session = createGameSession({
      callbacks: { onHolding: setHolding, onRoom, onStatus: setStatus },
      device: { ...currentDevice(), id: deviceId, pose: readPose(key) },
      url,
    });
    session.setView(currentView());
    sessionRef.current = session;
    if (canvasRef.current) {
      detachRef.current = session.attachCanvas(canvasRef.current);
    }
    return () => {
      detachRef.current?.();
      detachRef.current = null;
      sessionRef.current = null;
      session.dispose();
    };
  }, [url, deviceId]);

  useEffect(() => {
    sessionRef.current?.setDevice({ heightMm, label, widthMm });
  }, [heightMm, label, widthMm]);

  useEffect(() => {
    sessionRef.current?.setView({ mmPerPx, reducedMotion });
  }, [mmPerPx, reducedMotion]);

  const attachCanvas = useCallback((canvas: HTMLCanvasElement) => {
    canvasRef.current = canvas;
    detachRef.current = sessionRef.current?.attachCanvas(canvas) ?? null;
    return () => {
      detachRef.current?.();
      detachRef.current = null;
      canvasRef.current = null;
    };
  }, []);
  const spawnBall = useCallback(() => sessionRef.current?.spawnBall(), []);
  const flick = useCallback((velocity: Vec) => sessionRef.current?.flick(velocity), []);
  const setGravity = useCallback(
    (gravity: Vec | null) => sessionRef.current?.setGravity(gravity),
    [],
  );
  const setLayout = useCallback(
    (poses: { id: string; pose: Pose }[]) => sessionRef.current?.setLayout(poses),
    [],
  );

  return { attachCanvas, devices, flick, holding, setGravity, setLayout, spawnBall, status };
};
