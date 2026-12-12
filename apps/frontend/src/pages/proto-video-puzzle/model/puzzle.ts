import {
  bodyRect,
  deviceSpecs,
  layoutPresets,
  screenRect,
  unionBounds,
  type DeviceKind,
  type PlacedDevice,
  type Rect,
} from "#/shared/lib/tiles/index.ts";

export type VideoSceneId = "city-train" | "motion-stage" | "aquarium" | "camera";

export type VideoSceneOption = {
  id: VideoSceneId;
  label: string;
};

export type PuzzlePreset = {
  devices: PlacedDevice[];
  id: string;
  label: string;
};

export type CropRegion = {
  deviceId: string;
  sh: number;
  sw: number;
  sx: number;
  sy: number;
  targetHeight: number;
  targetRotated: boolean;
  targetWidth: number;
};

export type PuzzlePhase = "arranging" | "tracing" | "judged";

export const VIDEO_SCENES: readonly VideoSceneOption[] = [
  { id: "city-train", label: "走る電車と街 (サンプル映像)" },
  { id: "motion-stage", label: "動くラインと球体 (サンプル映像)" },
  { id: "aquarium", label: "泳ぐ魚群 (サンプル映像)" },
  { id: "camera", label: "カメラ撮影 (PC / スマホ)" },
];

const gap = 1;
const { phone } = deviceSpecs;
const landscapeStepX = phone.bodyHeight + gap;
const landscapeStepY = phone.bodyWidth + gap;

const gridPreset = ({
  columns,
  id,
  label,
  rows,
}: {
  columns: number;
  id: string;
  label: string;
  rows: number;
}): PuzzlePreset => {
  const devices: PlacedDevice[] = [];
  let index = 1;
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      devices.push({
        id: `p${index}`,
        kind: "phone",
        rotated: true,
        x: column * landscapeStepX,
        y: row * landscapeStepY,
      });
      index += 1;
    }
  }
  return { devices, id, label };
};

export const PUZZLE_PRESETS: readonly PuzzlePreset[] = [
  gridPreset({ columns: 2, id: "grid-2x2", label: "2×2 グリッド (スマホ 4 台)", rows: 2 }),
  ...layoutPresets.filter((preset) => preset.devices.length >= 2),
  gridPreset({ columns: 3, id: "grid-3x2", label: "3×2 グリッド (スマホ 6 台)", rows: 2 }),
];

export const computeCropRegions = (
  targets: readonly PlacedDevice[],
): Partial<Record<string, CropRegion>> => {
  if (targets.length === 0) {
    return {};
  }
  const screens = targets.map((device) => screenRect(device));
  const bounds = unionBounds(screens);
  const width = Math.max(1, bounds.width);
  const height = Math.max(1, bounds.height);
  const crops: Partial<Record<string, CropRegion>> = {};
  for (const [index, device] of targets.entries()) {
    const screen = screens.at(index);
    if (screen) {
      crops[device.id] = {
        deviceId: device.id,
        sh: screen.height / height,
        sw: screen.width / width,
        sx: (screen.x - bounds.x) / width,
        sy: (screen.y - bounds.y) / height,
        targetHeight: screen.height,
        targetRotated: device.rotated,
        targetWidth: screen.width,
      };
    }
  }
  return crops;
};

const seededRandom = (seed: number) => {
  let state = (seed % 2147483647) + 1;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
};

export const shuffleDevices = (
  targets: readonly PlacedDevice[],
  options: { allowRotation: boolean; seed: number },
): PlacedDevice[] => {
  if (targets.length <= 1) {
    return [...targets];
  }
  const rand = seededRandom(options.seed);
  const order = targets.map((_, index) => index);
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const left = order.at(i);
    const right = order.at(j);
    if (left !== undefined && right !== undefined) {
      order[i] = right;
      order[j] = left;
    }
  }
  if (order.every((value, index) => value === index)) {
    const first = order.at(0);
    const second = order.at(1);
    if (first !== undefined && second !== undefined) {
      order[0] = second;
      order[1] = first;
    }
  }

  const columns = Math.ceil(Math.sqrt(targets.length));
  const maxBodyWidth = Math.max(...targets.map((device) => bodyRect(device).width));
  const maxBodyHeight = Math.max(...targets.map((device) => bodyRect(device).height));
  const cellX = maxBodyWidth + 24;
  const cellY = maxBodyHeight + 24;

  return targets.map((target, index) => {
    const slot = order.at(index) ?? index;
    const column = slot % columns;
    const row = Math.floor(slot / columns);
    const jitterX = Math.round((rand() - 0.5) * 14);
    const jitterY = Math.round((rand() - 0.5) * 14);
    const flipped = options.allowRotation && rand() > 0.55;
    return {
      ...target,
      rotated: flipped ? !target.rotated : target.rotated,
      x: column * cellX + jitterX,
      y: row * cellY + jitterY,
    };
  });
};

export const appendPuzzleDevice = (
  targets: readonly PlacedDevice[],
  kind: DeviceKind,
): PlacedDevice[] => {
  const prefix = kind === "tablet" ? "t" : "p";
  const used = new Set(targets.map((device) => device.id));
  let index = 1;
  while (used.has(`${prefix}${index}`)) {
    index += 1;
  }
  const bounds = unionBounds(targets.map((device) => bodyRect(device)));
  const rotated = kind === "phone";
  return [
    ...targets,
    {
      id: `${prefix}${index}`,
      kind,
      rotated,
      x: bounds.x + bounds.width + gap,
      y: bounds.y,
    },
  ];
};

export const screenBoundsOf = (devices: readonly PlacedDevice[]): Rect =>
  unionBounds(devices.map((device) => screenRect(device)));
