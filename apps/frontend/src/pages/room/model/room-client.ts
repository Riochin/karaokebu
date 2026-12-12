import { hc } from "hono/client";
import {
  CLOSE_CODE,
  parsePose,
  parseServerMessage,
  type Ball,
  type Device,
  type Pose,
  type RoomDevice,
  type ClientMessage,
  type ServerMessage,
} from "room-protocol";
import { z } from "zod";

import { drawTable, readTableColors } from "#/pages/room/model/draw-table.ts";
import {
  describePose,
  findOpenings,
  rotate,
  scale,
  worldToLocal,
  type Opening,
  type PoseUpdate,
  type Vec,
} from "#/pages/room/model/geometry.ts";
import {
  beginHandoff,
  extrapolateBall,
  observeSeq,
  receiveAck,
  receiveHandoff,
  tickHandoff,
  type HandoffState,
} from "#/pages/room/model/handoff.ts";
import {
  applyImpulse,
  clampIntoDevice,
  flickVelocity,
  PHYSICS,
  screenGravity,
  stepBall,
  type PointerSample,
} from "#/pages/room/model/physics.ts";
import {
  createRealtimeSocket,
  estimateClockOffset,
  type ClockSample,
  type ConnectionStatus,
  type RealtimeSocket,
} from "#/shared/lib/realtime/index.ts";

import type { AppType } from "backend";

export type MotionPermission = "unsupported" | "prompt" | "granted" | "denied";

type WakeLockStatus = "unsupported" | "idle" | "active" | "error";

const settingsSchema = z.object({
  mmPerPx: z.number().positive().max(10),
  motionEnabled: z.boolean(),
  motionInvert: z.boolean(),
});

export type RoomSettings = z.infer<typeof settingsSchema>;

const identitySchema = z.object({ id: z.uuid(), secret: z.string().min(16).max(128) });

export type RoomSnapshot = {
  status: ConnectionStatus;
  devices: RoomDevice[];
  holding: boolean;
  settings: RoomSettings;
  motionPermission: MotionPermission;
  wakeLock: WakeLockStatus;
  viewportWidthPx: number;
  layoutMessage: string;
};

type MotionEventConstructor = typeof DeviceMotionEvent & {
  requestPermission?: () => Promise<"granted" | "denied">;
};

const SETTINGS_KEY = "karaokebu:room-settings";
const IDENTITY_KEY = "karaokebu:device";
const CLOCK_SAMPLES = 5;

export const SCREEN_WIDTH_RANGE_MM = { max: 2000, min: 20 };

const readStored = <T>(storage: Storage, key: string, schema: z.ZodType<T>) => {
  try {
    return schema.safeParse(JSON.parse(storage.getItem(key) ?? "null")).data;
  } catch {
    return null;
  }
};

const platformName = () => {
  const ua = navigator.userAgent;
  if (ua.includes("iPhone") || ua.includes("iPod")) {
    return "iPhone";
  }
  if (ua.includes("iPad") || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1)) {
    return "iPad";
  }
  return ua.includes("Android") ? "Android" : "PC";
};

export const createRoomClient = (roomId: string) => {
  const identity = readStored(sessionStorage, IDENTITY_KEY, identitySchema) ?? {
    id: crypto.randomUUID(),
    secret: crypto.randomUUID(),
  };
  sessionStorage.setItem(IDENTITY_KEY, JSON.stringify(identity));
  const poseKey = `karaokebu:pose:${roomId}`;
  const motionEvent: MotionEventConstructor | null =
    typeof DeviceMotionEvent === "undefined" ? null : DeviceMotionEvent;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const listeners = new Set<() => void>();
  let motionPermission: MotionPermission = "unsupported";
  if (motionEvent && window.isSecureContext) {
    motionPermission = motionEvent.requestPermission ? "prompt" : "granted";
  }

  let snapshot: RoomSnapshot = {
    devices: [],
    holding: false,
    layoutMessage: "",
    motionPermission,
    settings: {
      mmPerPx: window.matchMedia("(pointer: coarse)").matches ? 0.165 : 25.4 / 96,
      motionEnabled: true,
      motionInvert: false,
      ...readStored(localStorage, SETTINGS_KEY, settingsSchema.partial()),
    },
    status: "connecting",
    viewportWidthPx: window.innerWidth,
    wakeLock: "wakeLock" in navigator ? "idle" : "unsupported",
  };

  let self: Device = {
    heightMm: window.innerHeight * snapshot.settings.mmPerPx,
    id: identity.id,
    label: `${platformName()} ${identity.id.slice(0, 4).toUpperCase()}`,
    pose: parsePose(sessionStorage.getItem(poseKey) ?? "") ?? { rotation: 0, x: 0, y: 0 },
    widthMm: window.innerWidth * snapshot.settings.mmPerPx,
  };
  let others: RoomDevice[] = [];
  let openings: Opening[] = [];
  let ball: Ball | null = null;
  let handoff: HandoffState = { lastSeq: 0, outgoing: null };
  let gravity: Vec | null = null;
  let clockSamples: ClockSample[] = [];
  let clockOffset = 0;
  let trail: Vec[] = [];
  let pointerSamples: PointerSample[] = [];
  let socket: RealtimeSocket<ClientMessage> | null = null;
  let stop: (() => void) | null = null;

  const update = (patch: Partial<RoomSnapshot>) => {
    snapshot = { ...snapshot, ...patch };
    for (const listener of listeners) {
      listener();
    }
  };

  const serverNow = () => Date.now() + clockOffset;

  const setBall = (next: Ball | null) => {
    ball = next;
    if (!next) {
      trail = [];
    }
    if (snapshot.holding !== (next !== null)) {
      update({ holding: next !== null });
    }
  };

  const resizeSelf = () => {
    const { mmPerPx } = snapshot.settings;
    self = {
      ...self,
      heightMm: window.innerHeight * mmPerPx,
      widthMm: window.innerWidth * mmPerPx,
    };
    openings = findOpenings(self, others);
    socket?.send({ device: self, type: "device" });
    update({ viewportWidthPx: window.innerWidth });
  };

  const handleMotion = (event: DeviceMotionEvent) => {
    const a = event.accelerationIncludingGravity;
    if (a && a.x !== null && a.y !== null) {
      gravity = screenGravity(
        { x: a.x, y: a.y },
        "orientation" in screen ? screen.orientation.angle : 0,
        snapshot.settings.motionInvert,
      );
    }
  };

  const syncMotion = () => {
    window.removeEventListener("devicemotion", handleMotion);
    gravity = null;
    if (stop && snapshot.settings.motionEnabled && snapshot.motionPermission === "granted") {
      window.addEventListener("devicemotion", handleMotion);
    }
  };

  const handleMessage = (message: ServerMessage) => {
    switch (message.type) {
      case "room": {
        const mine = message.devices.find((d) => d.id === self.id);
        if (mine) {
          self = { ...self, pose: mine.pose };
          sessionStorage.setItem(poseKey, JSON.stringify(mine.pose));
        }
        others = message.devices.filter((d) => d.id !== self.id);
        openings = findOpenings(self, others);
        update({ devices: message.devices });
        return;
      }
      case "pong": {
        clockSamples = [
          ...clockSamples,
          { receivedAt: Date.now(), sentAt: message.t0, serverTime: message.serverTime },
        ].slice(-CLOCK_SAMPLES * 2);
        clockOffset = estimateClockOffset(clockSamples) ?? clockOffset;
        return;
      }
      case "handoff": {
        const result = receiveHandoff(handoff, message);
        handoff = result.state;
        socket?.send({ ...result.ack, type: "handoff-ack" });
        if (result.accepted) {
          const delay = serverNow() - result.accepted.sentAt;
          setBall(clampIntoDevice(extrapolateBall(result.accepted.ball, delay), self));
          socket?.send({ seq: result.accepted.seq, type: "take-ball" });
        }
        return;
      }
      case "handoff-ack": {
        handoff = receiveAck(handoff, message);
        return;
      }
      case "ball-taken": {
        handoff = observeSeq(handoff, message.seq);
        if (message.by !== self.id) {
          setBall(null);
        }
        return;
      }
      default: {
        message satisfies never;
      }
    }
  };

  const start = () => {
    let wakeLock: WakeLockSentinel | null = null;
    const acquireWakeLock = () => {
      if (snapshot.wakeLock === "unsupported" || document.visibilityState !== "visible") {
        return;
      }
      navigator.wakeLock.request("screen").then(
        (lock) => {
          if (!stop) {
            lock.release().catch(() => {});
            return;
          }
          wakeLock = lock;
          update({ wakeLock: "active" });
          lock.addEventListener("release", () => {
            update({ wakeLock: "idle" });
          });
        },
        (error: unknown) => {
          console.warn("Screen Wake Lock request failed", error);
          update({ wakeLock: "error" });
        },
      );
    };
    const clockTimers = new Set<ReturnType<typeof setTimeout>>();
    const roomSocket = createRealtimeSocket<ServerMessage, ClientMessage>({
      closeCodes: CLOSE_CODE,
      onMessage: handleMessage,
      onOpen: () => {
        roomSocket.send({
          device: self,
          holdsBall: ball !== null,
          secret: identity.secret,
          type: "hello",
        });
        for (let i = 0; i < CLOCK_SAMPLES; i++) {
          clockTimers.add(
            setTimeout(() => {
              roomSocket.send({ t0: Date.now(), type: "ping" });
            }, i * 120),
          );
        }
        acquireWakeLock();
      },
      onStatus: (status) => {
        update({ status });
      },
      parse: parseServerMessage,
      url: () =>
        hc<AppType>(window.location.origin).api.rooms[":roomId"].ws.$url({ param: { roomId } }),
    });
    const resync = setInterval(() => {
      roomSocket.send({ t0: Date.now(), type: "ping" });
    }, 30_000);
    socket = roomSocket;
    window.addEventListener("resize", resizeSelf);
    document.addEventListener("visibilitychange", acquireWakeLock);
    stop = () => {
      stop = null;
      socket = null;
      roomSocket.dispose();
      clearInterval(resync);
      for (const timer of clockTimers) {
        clearTimeout(timer);
      }
      window.removeEventListener("resize", resizeSelf);
      document.removeEventListener("visibilitychange", acquireWakeLock);
      wakeLock?.release().catch(() => {});
      syncMotion();
    };
    syncMotion();
  };

  const updateSettings = (patch: Partial<RoomSettings>) => {
    update({ settings: { ...snapshot.settings, ...patch } });
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(snapshot.settings));
    resizeSelf();
    syncMotion();
  };

  const push = (localVelocity: Vec) => {
    if (ball) {
      setBall(applyImpulse(ball, rotate(localVelocity, self.pose.rotation)));
    }
  };

  const setLayout = (poses: PoseUpdate[], message: string) => {
    const moved = new Map(poses.map((u) => [u.id, u.pose]));
    update({
      devices: snapshot.devices.map((d) => ({ ...d, pose: moved.get(d.id) ?? d.pose })),
      layoutMessage: message,
    });
    socket?.send({ poses, type: "layout" });
  };

  const step = (dt: number) => {
    const ticked = tickHandoff(handoff, {
      isPresent: (id) => others.some((d) => d.id === id),
      localNow: Date.now(),
    });
    handoff = ticked.state;
    if (ticked.resend) {
      socket?.send({ ...ticked.resend, type: "handoff" });
    }
    if (ticked.reclaimed) {
      setBall(clampIntoDevice(ticked.reclaimed, self));
    }
    if (!ball) {
      return;
    }
    const result = stepBall({
      ball,
      device: self,
      dt,
      gravity: gravity
        ? scale(rotate(gravity, self.pose.rotation), PHYSICS.tiltMmPerS2)
        : { x: 0, y: 0 },
      openings,
    });
    if (result.exit) {
      const started = beginHandoff(handoff, {
        ball: result.ball,
        localNow: Date.now(),
        serverNow: serverNow(),
        to: result.exit.neighborId,
      });
      handoff = started.state;
      socket?.send({ ...started.message, type: "handoff" });
      setBall(null);
      return;
    }
    setBall(result.ball);
    trail = reducedMotion.matches ? [] : [...trail, worldToLocal(self, result.ball)].slice(-14);
  };

  return {
    attachCanvas: (canvas: HTMLCanvasElement) => {
      const colors = readTableColors(canvas);
      let last = performance.now();
      let frame = 0;
      const loop = (now: number) => {
        step(Math.min((now - last) / 1000, 0.05));
        last = now;
        drawTable(canvas, {
          ball: ball && worldToLocal(self, ball),
          colors,
          device: self,
          mmPerPx: snapshot.settings.mmPerPx,
          openings,
          trail,
        });
        frame = requestAnimationFrame(loop);
      };
      frame = requestAnimationFrame(loop);
      return () => {
        cancelAnimationFrame(frame);
      };
    },
    calibrate: (widthMm: number) => {
      const { min, max } = SCREEN_WIDTH_RANGE_MM;
      if (!Number.isFinite(widthMm) || widthMm < min || widthMm > max) {
        return `${min} から ${max} までの数値を入力してください`;
      }
      updateSettings({ mmPerPx: widthMm / window.innerWidth });
      return `画面の横幅を ${widthMm} mm にしました`;
    },
    deviceId: self.id,
    getSnapshot: () => snapshot,
    placeDevice: (device: Device, pose: Pose, action: "移動しました" | "回転しました") => {
      setLayout([{ id: device.id, pose }], `${device.label} を${action}: ${describePose(pose)}`);
    },
    push,
    requestMotionPermission: () => {
      motionEvent?.requestPermission?.().then(
        (result) => {
          update({ motionPermission: result });
          syncMotion();
        },
        (error: unknown) => {
          console.warn("DeviceMotionEvent.requestPermission failed", error);
          update({ motionPermission: "denied" });
        },
      );
    },
    setLayout,
    spawnBall: () => {
      const seq = Math.max(handoff.lastSeq + 1, Math.floor(serverNow()));
      handoff = observeSeq(handoff, seq);
      setBall({ vx: 0, vy: 0, x: self.pose.x, y: self.pose.y });
      socket?.send({ seq, type: "take-ball" });
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      if (!stop) {
        start();
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          stop?.();
        }
      };
    },
    trackPointer: (
      phase: "down" | "move" | "up" | "cancel",
      { timeStamp, clientX, clientY }: { timeStamp: number; clientX: number; clientY: number },
    ) => {
      const sample: PointerSample = { t: timeStamp, x: clientX, y: clientY };
      if (phase === "down" || phase === "cancel") {
        pointerSamples = phase === "down" ? [sample] : [];
        return;
      }
      pointerSamples = [...pointerSamples, sample].slice(-16);
      if (phase === "up") {
        const velocity = flickVelocity(pointerSamples, snapshot.settings.mmPerPx);
        pointerSamples = [];
        if (velocity) {
          push(velocity);
        }
      }
    },
    updateSettings,
  };
};

export type RoomClient = ReturnType<typeof createRoomClient>;
