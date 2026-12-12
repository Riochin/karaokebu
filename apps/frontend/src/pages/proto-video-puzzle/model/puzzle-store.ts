import {
  judgeStroke,
  nearestEdge,
  toHardwareLocal,
  type LocalPoint,
  type StrokeJudgement,
  type StrokeSegment,
} from "#/pages/proto-video-puzzle/model/judge.ts";
import {
  appendPuzzleDevice,
  computeCropRegions,
  PUZZLE_PRESETS,
  shuffleDevices,
  type CropRegion,
  type PuzzlePhase,
  type VideoSceneId,
} from "#/pages/proto-video-puzzle/model/puzzle.ts";
import {
  screenRect,
  type DeviceKind,
  type PlacedDevice,
  type TilePointerEvent,
} from "#/shared/lib/tiles/index.ts";

type CameraStatus = "idle" | "starting" | "active" | "error";

export type VideoPuzzleSnapshot = {
  allowRotation: boolean;
  cameraError: string;
  cameraStatus: CameraStatus;
  crops: Partial<Record<string, CropRegion>>;
  devices: PlacedDevice[];
  judgement: StrokeJudgement | null;
  phase: PuzzlePhase;
  presetId: string;
  sceneId: VideoSceneId;
  segments: StrokeSegment[];
  targets: PlacedDevice[];
};

type ActiveSegment = {
  deviceId: string;
  enterEdge: StrokeSegment["enterEdge"];
  enterOffsetMm: number;
  points: LocalPoint[];
  startedAt: number;
};

const autoJudgeDelayMs = 650;

export const createVideoPuzzleStore = () => {
  const initialPreset = PUZZLE_PRESETS.at(0);
  const initialTargets = initialPreset?.devices ?? [];
  let seedCounter = 17;
  let activeSegment: ActiveSegment | null = null;
  let judgeTimer: ReturnType<typeof setTimeout> | null = null;
  let cameraVideo: HTMLVideoElement | null = null;
  let cameraStream: MediaStream | null = null;
  const listeners = new Set<() => void>();

  let snapshot: VideoPuzzleSnapshot = {
    allowRotation: false,
    cameraError: "",
    cameraStatus: "idle",
    crops: computeCropRegions(initialTargets),
    devices: shuffleDevices(initialTargets, { allowRotation: false, seed: seedCounter }),
    judgement: null,
    phase: "arranging",
    presetId: initialPreset?.id ?? "",
    sceneId: "city-train",
    segments: [],
    targets: initialTargets,
  };

  const emit = () => {
    for (const listener of listeners) {
      listener();
    }
  };

  const clearTimer = () => {
    if (judgeTimer !== null) {
      clearTimeout(judgeTimer);
      judgeTimer = null;
    }
  };

  const update = (next: Partial<VideoPuzzleSnapshot>) => {
    snapshot = { ...snapshot, ...next };
    emit();
  };

  const stopCamera = () => {
    if (cameraStream) {
      for (const track of cameraStream.getTracks()) {
        track.stop();
      }
      cameraStream = null;
    }
    if (cameraVideo) {
      cameraVideo.srcObject = null;
      cameraVideo = null;
    }
  };

  const startCamera = async () => {
    stopCamera();
    if (typeof navigator === "undefined" || !("mediaDevices" in navigator)) {
      update({
        cameraError: "このブラウザではカメラを利用できません",
        cameraStatus: "error",
      });
      return;
    }
    update({ cameraError: "", cameraStatus: "starting" });
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: "environment" },
      });
      if (snapshot.sceneId !== "camera") {
        for (const track of stream.getTracks()) {
          track.stop();
        }
        return;
      }
      cameraStream = stream;
      const video = document.createElement("video");
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;
      cameraVideo = video;
      await video.play();
      update({ cameraError: "", cameraStatus: "active" });
    } catch {
      update({
        cameraError: "カメラを起動できませんでした (権限や接続を確認してください)",
        cameraStatus: "error",
      });
    }
  };

  const resetRound = (targets: PlacedDevice[], nextPresetId = snapshot.presetId) => {
    clearTimer();
    activeSegment = null;
    seedCounter += 13;
    update({
      crops: computeCropRegions(targets),
      devices: shuffleDevices(targets, {
        allowRotation: snapshot.allowRotation,
        seed: seedCounter,
      }),
      judgement: null,
      phase: "arranging",
      presetId: nextPresetId,
      segments: [],
      targets,
    });
  };

  const finalizeJudgement = () => {
    clearTimer();
    if (snapshot.phase !== "tracing" || snapshot.segments.length === 0) {
      return;
    }
    update({
      judgement: judgeStroke(snapshot.targets, snapshot.segments),
      phase: "judged",
    });
  };

  return {
    addDevice: (kind: DeviceKind) => {
      resetRound(appendPuzzleDevice(snapshot.targets, kind));
    },
    beginTracing: () => {
      clearTimer();
      activeSegment = null;
      update({ judgement: null, phase: "tracing", segments: [] });
    },
    choosePreset: (presetId: string) => {
      const preset = PUZZLE_PRESETS.find((item) => item.id === presetId);
      if (!preset) {
        return;
      }
      resetRound(preset.devices, preset.id);
    },
    chooseScene: (sceneId: VideoSceneId) => {
      update({ sceneId });
      if (sceneId === "camera") {
        startCamera().catch(() => {});
      } else {
        stopCamera();
        update({ cameraError: "", cameraStatus: "idle" });
      }
    },
    getActiveSegment: () => activeSegment,
    getCameraVideo: () =>
      cameraVideo && cameraVideo.readyState >= 2 && cameraVideo.videoWidth > 0 ? cameraVideo : null,
    getSnapshot: () => snapshot,
    judgeNow: () => {
      finalizeJudgement();
    },
    onPointer: (event: TilePointerEvent) => {
      if (snapshot.phase !== "tracing") {
        return;
      }
      const device = snapshot.devices.find((item) => item.id === event.deviceId);
      const target = snapshot.targets.find((item) => item.id === event.deviceId);
      if (!device || !target) {
        return;
      }
      const currentScreen = screenRect(device);
      const targetScreen = screenRect(target);
      const local = toHardwareLocal(
        { x: event.x, y: event.y },
        {
          currentScreen,
          rotatedRelative: device.rotated !== target.rotated,
          targetScreen,
        },
      );
      const edge = nearestEdge(local, {
        height: targetScreen.height,
        width: targetScreen.width,
      });

      if (event.type === "down") {
        clearTimer();
        activeSegment = {
          deviceId: device.id,
          enterEdge: edge.edge,
          enterOffsetMm: edge.offsetMm,
          points: [local],
          startedAt: event.time,
        };
        return;
      }

      if (event.type === "move" && activeSegment?.deviceId === device.id) {
        activeSegment.points.push(local);
        return;
      }

      if (event.type === "up" && activeSegment?.deviceId === device.id) {
        activeSegment.points.push(local);
        const completed: StrokeSegment = {
          deviceId: activeSegment.deviceId,
          endedAt: event.time,
          enterEdge: activeSegment.enterEdge,
          enterOffsetMm: activeSegment.enterOffsetMm,
          exitEdge: edge.edge,
          exitOffsetMm: edge.offsetMm,
          points: activeSegment.points,
          startedAt: activeSegment.startedAt,
        };
        activeSegment = null;
        update({ segments: [...snapshot.segments, completed] });
        clearTimer();
        judgeTimer = setTimeout(() => {
          finalizeJudgement();
        }, autoJudgeDelayMs);
      }
    },
    removeLastDevice: () => {
      if (snapshot.targets.length <= 2) {
        return;
      }
      resetRound(snapshot.targets.slice(0, -1));
    },
    reshuffle: () => {
      resetRound(snapshot.targets);
    },
    returnToArranging: () => {
      clearTimer();
      activeSegment = null;
      update({ judgement: null, phase: "arranging", segments: [] });
    },
    setAllowRotation: (allowRotation: boolean) => {
      clearTimer();
      activeSegment = null;
      seedCounter += 13;
      update({
        allowRotation,
        devices: shuffleDevices(snapshot.targets, { allowRotation, seed: seedCounter }),
        judgement: null,
        phase: "arranging",
        segments: [],
      });
    },
    setDevices: (devices: PlacedDevice[]) => {
      update({ devices });
    },
    snapToTargetLayout: () => {
      clearTimer();
      activeSegment = null;
      update({
        devices: [...snapshot.targets],
        judgement: null,
        phase: "arranging",
        segments: [],
      });
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          clearTimer();
          stopCamera();
        }
      };
    },
  };
};

export type VideoPuzzleStore = ReturnType<typeof createVideoPuzzleStore>;
