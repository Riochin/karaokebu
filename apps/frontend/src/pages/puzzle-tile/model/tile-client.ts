import { pinchEdge, type Vec } from "tiling-puzzle";
import {
  CLOSE_CODE,
  parsePuzzleServerMessage,
  type PuzzleClientMessage,
  type PuzzleServerMessage,
  type PuzzleState,
  type TileDevice,
} from "websocket-contract";
import { z } from "zod";

import { mediaUrl, socketUrl } from "#/entities/puzzle/index.ts";
import {
  CARD_SHORT_SIDE_MM,
  detectDevice,
  displayNameOf,
  sizeFromMmPerPx,
  type Detection,
} from "#/pages/puzzle-tile/model/device-catalog.ts";
import { playFeedback, unlockFeedback } from "#/pages/puzzle-tile/model/feedback.ts";
import {
  openLiveMedia,
  openStillMedia,
  type PuzzleMedia,
} from "#/pages/puzzle-tile/model/media.ts";
import {
  cssToPhysicalMm,
  drawScene,
  physicalInsets,
  physicalViewSize,
  TRAIL_LIFE_MS,
  type Screen,
} from "#/pages/puzzle-tile/model/render.ts";
import {
  createRealtimeSocket,
  createServerClock,
  type ConnectionStatus,
  type RealtimeSocket,
} from "#/shared/lib/realtime.ts";
import { createStore } from "#/shared/lib/store.ts";

type TileStream = Omit<Extract<PuzzleServerMessage, { type: "track" }>, "type">;

export type TileSnapshot = {
  status: ConnectionStatus;
  state: PuzzleState | null;
  stream: TileStream | null;
  detection: Detection;
  device: TileDevice;
  mediaStatus: "none" | "loading" | "ready" | "error";
  mediaCountdown: number | null;
  fullscreen: "unsupported" | "on" | "off" | "standalone";
  screenAngle: number;
  guided: boolean;
  helpOffered: boolean;
};

const modelHintSchema = z.object({ model: z.string().max(100).optional() });

const identitySchema = z.object({ id: z.uuid(), secret: z.string().min(16).max(128) });
const cardSchema = z.object({ mmPerPx: z.number().positive().max(2) });

const IDENTITY_KEY = "karaokebu:puzzle-device";
const CARD_KEY = "karaokebu:puzzle-card";
const GUIDED_KEY = "karaokebu:puzzle-guided";

const readStored = <T>(storage: Storage, key: string, schema: z.ZodType<T>) => {
  try {
    return schema.safeParse(JSON.parse(storage.getItem(key) ?? "null")).data;
  } catch {
    return null;
  }
};

const isIosHomeScreenApp = () =>
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

const currentScreen = (mmPerPx: number): Screen => {
  const angle = "orientation" in screen ? screen.orientation.angle : 0;
  const screenHeight =
    angle % 180 === 0
      ? Math.max(screen.width, screen.height)
      : Math.min(screen.width, screen.height);
  return {
    angle,
    cssHeight: isIosHomeScreenApp()
      ? Math.max(window.innerHeight, screenHeight)
      : window.innerHeight,
    cssWidth: window.innerWidth,
    dpr: window.devicePixelRatio,
    mmPerPx,
    visibleHeight: window.innerHeight,
  };
};

const fullscreenState = (): TileSnapshot["fullscreen"] => {
  if (isIosHomeScreenApp()) {
    return "standalone";
  }
  if (!document.fullscreenEnabled) {
    return "unsupported";
  }
  return document.fullscreenElement ? "on" : "off";
};

const clampMm = (value: number) => Math.min(Math.max(value, 10), 600);

const deviceFor = (detection: Detection): TileDevice => {
  const view = physicalViewSize(currentScreen(detection.size.mmPerPx));
  const viewWidthMm = clampMm(view.width * detection.size.mmPerPx);
  const viewHeightMm = clampMm(view.height * detection.size.mmPerPx);
  return {
    label: displayNameOf(detection.size.label).slice(0, 40),
    resolution: {
      height: Math.round(screen.height * window.devicePixelRatio),
      width: Math.round(screen.width * window.devicePixelRatio),
    },
    sizeSource: detection.size.sizeSource,
    spec: {
      bodyHeightMm: clampMm(Math.max(detection.size.bodyHeightMm, viewHeightMm)),
      bodyWidthMm: clampMm(Math.max(detection.size.bodyWidthMm, viewWidthMm)),
      viewHeightMm,
      viewWidthMm,
    },
  };
};

export const createTileClient = (roomId: string) => {
  const identity = readStored(sessionStorage, IDENTITY_KEY, identitySchema) ?? {
    id: crypto.randomUUID(),
    secret: crypto.randomUUID(),
  };
  sessionStorage.setItem(IDENTITY_KEY, JSON.stringify(identity));
  let model = "";
  let socket: RealtimeSocket<PuzzleClientMessage> | null = null;
  const clock = createServerClock();
  let media: { key: string; current: PuzzleMedia | null } | null = null;
  let stroke: { points: Vec[]; startAt: number } | null = null;
  let trail: { x: number; y: number; at: number; first: boolean }[] = [];
  let enterTimer: ReturnType<typeof setTimeout> | null = null;
  const timers: { help?: ReturnType<typeof setTimeout> } = {};
  let helpDismissed = false;

  const resolveDetection = () => {
    const info = {
      dpr: window.devicePixelRatio,
      maxTouchPoints: navigator.maxTouchPoints,
      model,
      screenHeight: screen.height,
      screenWidth: screen.width,
      userAgent: navigator.userAgent,
    };
    const detection = detectDevice(info);
    const card = readStored(localStorage, CARD_KEY, cardSchema);
    return detection.size.sizeSource === "catalog" || !card
      ? detection
      : {
          ...detection,
          size: sizeFromMmPerPx(info, {
            label: detection.size.label,
            mmPerPx: card.mmPerPx,
            sizeSource: "card",
          }),
        };
  };

  const initialDetection = resolveDetection();
  const store = createStore<TileSnapshot>({
    detection: initialDetection,
    device: deviceFor(initialDetection),
    fullscreen: fullscreenState(),
    guided: sessionStorage.getItem(GUIDED_KEY) === "1",
    helpOffered: false,
    mediaCountdown: null,
    mediaStatus: "none",
    screenAngle: currentScreen(initialDetection.size.mmPerPx).angle,
    state: null,
    status: "connecting",
    stream: null,
  });

  const canEnter = (snapshot: TileSnapshot) =>
    snapshot.status === "open" &&
    snapshot.fullscreen !== "off" &&
    snapshot.detection.size.sizeSource !== "estimate" &&
    snapshot.guided &&
    snapshot.state !== null &&
    snapshot.state.puzzle !== null &&
    !snapshot.state.puzzle.placements.some((p) => p.id === identity.id);

  const scheduleEnter = () => {
    if (enterTimer !== null) {
      clearTimeout(enterTimer);
    }
    if (!canEnter(store.getSnapshot())) {
      return;
    }
    enterTimer = setTimeout(() => {
      const snapshot = store.getSnapshot();
      if (canEnter(snapshot)) {
        socket?.send({ device: snapshot.device, type: "device" });
        socket?.send({ type: "enter" });
      }
    }, 400);
  };

  const update = (patch: Partial<TileSnapshot>) => {
    store.update(patch);
    scheduleEnter();
  };

  const restartHelpTimer = () => {
    clearTimeout(timers.help);
    if (store.getSnapshot().helpOffered) {
      update({ helpOffered: false });
    }
    if (!helpDismissed) {
      timers.help = setTimeout(() => {
        update({ helpOffered: true });
      }, 20_000);
    }
  };

  const refreshDevice = () => {
    const detection = resolveDetection();
    const device = deviceFor(detection);
    // oxlint-disable-next-line no-console -- 参加者に見せない端末情報は開発者ツールで確かめる
    console.log("puzzle device", { detection, device, id: identity.id, roomId });
    update({
      detection,
      device,
      fullscreen: fullscreenState(),
      screenAngle: currentScreen(detection.size.mmPerPx).angle,
    });
    socket?.send({ device, type: "device" });
  };

  const syncMedia = () => {
    const { state: roomState, stream } = store.getSnapshot();
    const choice = roomState?.puzzle?.image ?? null;
    const track = stream?.track?.name ?? null;
    const relayUrl = stream?.relayUrl ?? null;
    const live =
      choice?.kind === "live" && track && relayUrl ? { relayUrl, streamId: roomId, track } : null;
    const key = live ? JSON.stringify(live) : choice && mediaUrl(roomId, choice);
    if (key === (media?.key ?? null)) {
      return;
    }
    media?.current?.dispose();
    media = null;
    update({
      mediaCountdown: null,
      mediaStatus: key || choice?.kind === "live" ? "loading" : "none",
    });
    if (!choice || !key) {
      return;
    }
    if (live) {
      media = {
        current: openLiveMedia(live, clock.now, ({ status, countdown }) => {
          update({ mediaCountdown: countdown, mediaStatus: status });
        }),
        key,
      };
      return;
    }
    const slot: { key: string; current: PuzzleMedia | null } = { current: null, key };
    media = slot;
    openStillMedia(key).then(
      (opened) => {
        if (media !== slot) {
          opened.dispose();
          return;
        }
        slot.current = opened;
        update({ mediaStatus: "ready" });
      },
      (error: unknown) => {
        console.warn("Failed to load the puzzle media", error);
        update({ mediaStatus: "error" });
      },
    );
  };

  const handleMessage = (message: PuzzleServerMessage) => {
    if (message.type === "pong") {
      clock.receive(message);
      return;
    }
    if (message.type === "track") {
      const { type: _type, ...stream } = message;
      update({ stream });
      syncMedia();
      return;
    }
    if (message.type === "state") {
      const { type: _type, ...state } = message;
      const previous = store.getSnapshot().state;
      const restarted = state.puzzle?.startedAt !== previous?.puzzle?.startedAt;
      update({ state });
      if (previous && state.solvedAt !== null && previous.solvedAt === null) {
        playFeedback("solved");
      } else if (previous && state.judgement && state.judgement.at !== previous.judgement?.at) {
        const own = state.judgement.results.findLast((r) =>
          r.strokes.some((pinched) => pinched.deviceId === identity.id),
        );
        if (own) {
          playFeedback(own.outcome === "linked" ? "linked" : "missed");
        }
      }
      if (restarted) {
        restartHelpTimer();
      }
      syncMedia();
    }
  };

  const subscribe = store.subscribeWith(() => {
    let wakeLock: WakeLockSentinel | null = null;
    const acquireWakeLock = () => {
      if (!("wakeLock" in navigator) || document.visibilityState !== "visible") {
        return;
      }
      navigator.wakeLock.request("screen").then(
        (lock) => {
          wakeLock = lock;
        },
        (error: unknown) => {
          console.warn("Screen Wake Lock request failed", error);
        },
      );
    };
    const puzzleSocket = createRealtimeSocket<PuzzleServerMessage, PuzzleClientMessage>({
      closeCodes: CLOSE_CODE,
      onMessage: handleMessage,
      onOpen: () => {
        const { device, guided } = store.getSnapshot();
        puzzleSocket.send({
          device,
          id: identity.id,
          role: "tile",
          secret: identity.secret,
          type: "hello",
        });
        if (guided) {
          puzzleSocket.send({ type: "ready" });
        }
        clock.burst();
        acquireWakeLock();
      },
      onStatus: (status) => {
        update(status === "rejected" ? { state: null, status, stream: null } : { status });
      },
      parse: parsePuzzleServerMessage,
      url: () => socketUrl(roomId),
    });
    const stopClock = clock.start((t0) => {
      puzzleSocket.send({ t0, type: "ping" });
    });
    socket = puzzleSocket;
    window.addEventListener("resize", refreshDevice);
    document.addEventListener("fullscreenchange", refreshDevice);
    document.addEventListener("visibilitychange", acquireWakeLock);
    navigator.userAgentData?.getHighEntropyValues(["model"]).then(
      (values) => {
        model = modelHintSchema.safeParse(values).data?.model ?? "";
        refreshDevice();
      },
      (error: unknown) => {
        console.warn("Client Hints are not available", error);
      },
    );
    return () => {
      socket = null;
      puzzleSocket.dispose();
      stopClock();
      media?.current?.dispose();
      media = null;
      window.removeEventListener("resize", refreshDevice);
      document.removeEventListener("fullscreenchange", refreshDevice);
      if (enterTimer !== null) {
        clearTimeout(enterTimer);
      }
      clearTimeout(timers.help);
      document.removeEventListener("visibilitychange", acquireWakeLock);
      wakeLock?.release().catch(() => {});
    };
  });

  const finishStroke = () => {
    const current = stroke;
    stroke = null;
    if (!current) {
      return;
    }
    const { detection, fullscreen } = store.getSnapshot();
    const { mmPerPx } = detection.size;
    const screenNow = currentScreen(mmPerPx);
    const view = physicalViewSize(screenNow);
    const hidden = physicalInsets(
      {
        bottom:
          fullscreen === "standalone"
            ? (screenNow.cssHeight - screenNow.visibleHeight) * mmPerPx
            : 0,
        left: 0,
        right: 0,
        top: 0,
      },
      screenNow.angle,
    );
    const pinch = pinchEdge(
      current.points,
      { height: view.height * mmPerPx, width: view.width * mmPerPx },
      hidden,
    );
    if (pinch) {
      playFeedback("pinch");
      socket?.send({
        stroke: { ...pinch, endAt: clock.now(), startAt: current.startAt },
        type: "pinch",
      });
    }
  };

  return {
    attachCanvas: (canvas: HTMLCanvasElement) => {
      const ctx = canvas.getContext("2d");
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
      let frame = 0;
      const loop = () => {
        frame = requestAnimationFrame(loop);
        const { detection, state } = store.getSnapshot();
        const self = state?.puzzle?.placements.find((p) => p.id === identity.id);
        if (!ctx || !state?.puzzle || !self) {
          return;
        }
        const view = currentScreen(detection.size.mmPerPx);
        const width = Math.round(view.cssWidth * view.dpr);
        const height = Math.round(view.cssHeight * view.dpr);
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
        const { judgement } = state;
        const now = performance.now();
        trail = trail.filter((point) => now - point.at < TRAIL_LIFE_MS);
        const own = judgement?.results.findLast((r) =>
          r.strokes.some((pinched) => pinched.deviceId === identity.id),
        );
        const ownEdge = own?.strokes.find((pinched) => pinched.deviceId === identity.id)?.edge;
        drawScene(ctx, view, {
          links: state.links,
          media: media?.current?.frame(clock.now() - state.puzzle.startedAt) ?? null,
          pinch:
            judgement && own && ownEdge
              ? { edge: ownEdge, outcome: own.outcome, sinceMs: clock.now() - judgement.at }
              : null,
          placements: state.puzzle.placements,
          reducedMotion: reducedMotion.matches,
          self,
          sinceSolvedMs: state.solvedAt === null ? null : clock.now() - state.solvedAt,
          specs: new Map(state.tiles.map((t) => [t.id, t.spec])),
          trail: trail.map(({ at, ...point }) => ({ ...point, ageMs: now - at })),
        });
      };
      frame = requestAnimationFrame(loop);
      return () => {
        cancelAnimationFrame(frame);
      };
    },
    calibrateWithCard: (cardWidthPx: number) => {
      localStorage.setItem(CARD_KEY, JSON.stringify({ mmPerPx: CARD_SHORT_SIDE_MM / cardWidthPx }));
      refreshDevice();
    },
    deviceId: identity.id,
    dismissHelp: () => {
      helpDismissed = true;
      restartHelpTimer();
    },
    enterFullscreen: () => {
      document.documentElement
        .requestFullscreen({ navigationUI: "hide" })
        .catch((error: unknown) => {
          console.warn("Fullscreen request failed", error);
        });
    },
    finishGuide: () => {
      sessionStorage.setItem(GUIDED_KEY, "1");
      unlockFeedback();
      socket?.send({ type: "ready" });
      update({ guided: true });
    },
    getSnapshot: store.getSnapshot,
    subscribe,
    trackPointer: (phase: "down" | "move" | "up" | "cancel", clientX: number, clientY: number) => {
      const point = cssToPhysicalMm(
        currentScreen(store.getSnapshot().detection.size.mmPerPx),
        clientX,
        clientY,
      );
      if (phase === "down" || stroke) {
        trail.push({ at: performance.now(), first: phase === "down", x: clientX, y: clientY });
      }
      if (phase === "down") {
        restartHelpTimer();
        playFeedback("touch");
        stroke = { points: [point], startAt: clock.now() };
        return;
      }
      if (!stroke) {
        return;
      }
      const kept =
        stroke.points.length >= 1500
          ? [...stroke.points.slice(0, 50), ...stroke.points.slice(-1000)]
          : stroke.points;
      stroke.points = [...kept, point];
      if (phase !== "move") {
        unlockFeedback();
        finishStroke();
      }
    },
  };
};

export type TileClient = ReturnType<typeof createTileClient>;
