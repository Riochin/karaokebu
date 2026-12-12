import { applyImpulse, BALL_RADIUS_MM, clampIntoDevice, stepBall } from "#/entities/ball/index.ts";
import {
  findOpenings,
  toWorldDirection,
  worldToLocal,
  type Opening,
} from "#/entities/device/index.ts";
import {
  beginHandoff,
  createHandoffState,
  extrapolateBall,
  observeSeq,
  receiveAck,
  receiveHandoff,
  tickHandoff,
  type HandoffState,
} from "#/features/ball-handoff/index.ts";
import { worldGravity } from "#/features/motion-control/index.ts";
import {
  CLOCK_SAMPLE_COUNT,
  createRoomSocket,
  estimateClockOffset,
  type ClockSample,
  type ConnectionStatus,
  type RoomSocket,
} from "#/features/room-connection/index.ts";
import { drawTable, readTableColors } from "#/widgets/ball-table/model/draw-table.ts";

import type { Vec } from "#/shared/lib/vector/index.ts";

import type { Ball, ClientMessage, Device, Pose, RoomDevice, ServerMessage } from "room-protocol";

const CLOCK_SAMPLE_INTERVAL_MS = 120;
const CLOCK_RESYNC_INTERVAL_MS = 30_000;
const MAX_FRAME_S = 0.05;
const TRAIL_LENGTH = 14;

type DevicePatch = Pick<Device, "label" | "widthMm" | "heightMm">;

type SessionView = { mmPerPx: number; reducedMotion: boolean };

export type SessionCallbacks = {
  onRoom: (devices: RoomDevice[]) => void;
  onStatus: (status: ConnectionStatus) => void;
  onHolding: (holding: boolean) => void;
};

export type GameSession = {
  setDevice: (patch: DevicePatch) => void;
  setLayout: (poses: { id: string; pose: Pose }[]) => void;
  setGravity: (screenGravity: Vec | null) => void;
  setView: (view: SessionView) => void;
  spawnBall: () => void;
  flick: (localVelocity: Vec) => void;
  attachCanvas: (canvas: HTMLCanvasElement) => () => void;
  dispose: () => void;
};

export const createGameSession = ({
  url,
  device: initialDevice,
  callbacks,
}: {
  url: string;
  device: Device;
  callbacks: SessionCallbacks;
}): GameSession => {
  let self = initialDevice;
  let others: RoomDevice[] = [];
  let openings: Opening[] = [];
  let ball: Ball | null = null;
  let handoff: HandoffState = createHandoffState();
  let gravity: Vec | null = null;
  let view: SessionView = { mmPerPx: 0.25, reducedMotion: false };
  let clockSamples: ClockSample[] = [];
  let clockOffset = 0;
  let trail: Vec[] = [];
  let holding = false;
  let clockTimers: ReturnType<typeof setTimeout>[] = [];
  let socket: RoomSocket | null = null;

  const send = (message: ClientMessage) => {
    socket?.send(message);
  };

  const clearClockTimers = () => {
    for (const timer of clockTimers) {
      clearTimeout(timer);
    }
  };

  const serverNow = () => Date.now() + clockOffset;

  const recomputeOpenings = () => {
    openings = findOpenings(self, others);
  };

  const updateHolding = () => {
    const next = ball !== null;
    if (next !== holding) {
      holding = next;
      callbacks.onHolding(next);
    }
  };

  const setBall = (next: Ball | null) => {
    ball = next;
    if (!next) {
      trail = [];
    }
    updateHolding();
  };

  const sendPing = () => {
    send({ t0: Date.now(), type: "ping" });
  };

  const startClockSync = () => {
    clearClockTimers();
    clockTimers = Array.from({ length: CLOCK_SAMPLE_COUNT }, (_, i) =>
      setTimeout(sendPing, i * CLOCK_SAMPLE_INTERVAL_MS),
    );
  };

  const onMessage = (message: ServerMessage) => {
    switch (message.type) {
      case "room": {
        const mine = message.devices.find((d) => d.id === self.id);
        if (mine) {
          self = { ...self, pose: mine.pose };
        }
        others = message.devices.filter((d) => d.id !== self.id);
        recomputeOpenings();
        callbacks.onRoom(message.devices);
        return;
      }
      case "pong": {
        clockSamples = [
          ...clockSamples,
          { receivedAt: Date.now(), sentAt: message.t0, serverTime: message.serverTime },
        ].slice(-CLOCK_SAMPLE_COUNT * 2);
        clockOffset = estimateClockOffset(clockSamples) ?? clockOffset;
        return;
      }
      case "handoff": {
        const result = receiveHandoff(handoff, message);
        handoff = result.state;
        send({ seq: result.ack.seq, to: result.ack.to, type: "handoff-ack" });
        if (result.accepted) {
          const delay = serverNow() - result.accepted.sentAt;
          setBall(clampIntoDevice(extrapolateBall(result.accepted.ball, delay), self));
          send({ seq: result.accepted.seq, type: "take-ball" });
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

  const roomSocket = createRoomSocket({
    onMessage,
    onOpen: () => {
      send({ device: self, holdsBall: ball !== null, type: "hello" });
      startClockSync();
    },
    onStatus: callbacks.onStatus,
    url,
  });
  socket = roomSocket;

  const resyncTimer = setInterval(sendPing, CLOCK_RESYNC_INTERVAL_MS);

  const step = (dt: number) => {
    const ticked = tickHandoff(handoff, {
      isPresent: (id) => others.some((d) => d.id === id),
      localNow: Date.now(),
    });
    handoff = ticked.state;
    if (ticked.resend) {
      send({ ...ticked.resend, type: "handoff" });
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
      gravity: gravity ? worldGravity(gravity, self.pose.rotation) : { x: 0, y: 0 },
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
      send({ ...started.message, type: "handoff" });
      setBall(null);
      return;
    }
    setBall(result.ball);
    if (!view.reducedMotion) {
      trail = [...trail, worldToLocal(self, result.ball)].slice(-TRAIL_LENGTH);
    }
  };

  return {
    attachCanvas: (canvas) => {
      let frame = 0;
      let last = performance.now();
      const colors = readTableColors(canvas);
      const loop = (now: number) => {
        step(Math.min((now - last) / 1000, MAX_FRAME_S));
        last = now;
        drawTable(canvas, {
          ball: ball && worldToLocal(self, ball),
          colors,
          device: self,
          mmPerPx: view.mmPerPx,
          openings,
          radius: BALL_RADIUS_MM,
          trail: view.reducedMotion ? [] : trail,
        });
        frame = requestAnimationFrame(loop);
      };
      frame = requestAnimationFrame(loop);
      return () => {
        cancelAnimationFrame(frame);
      };
    },
    dispose: () => {
      clearClockTimers();
      clearInterval(resyncTimer);
      roomSocket.dispose();
    },
    flick: (localVelocity) => {
      if (ball) {
        setBall(applyImpulse(ball, toWorldDirection(self, localVelocity)));
      }
    },
    setDevice: (patch) => {
      self = { ...self, ...patch };
      recomputeOpenings();
      send({ device: self, type: "device" });
    },
    setGravity: (next) => {
      gravity = next;
    },
    setLayout: (poses) => {
      send({ poses, type: "layout" });
    },
    setView: (next) => {
      view = next;
      if (next.reducedMotion) {
        trail = [];
      }
    },
    spawnBall: () => {
      const seq = Math.max(handoff.lastSeq + 1, Math.floor(serverNow()));
      handoff = observeSeq(handoff, seq);
      setBall({ vx: 0, vy: 0, x: self.pose.x, y: self.pose.y });
      send({ seq, type: "take-ball" });
    },
  };
};
