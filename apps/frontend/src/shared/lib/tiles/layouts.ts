import { deviceSpecs } from "#/shared/lib/tiles/devices.ts";

import type { DeviceKind, PlacedDevice } from "#/shared/lib/tiles/types.ts";

export type LayoutPreset = {
  devices: PlacedDevice[];
  id: string;
  label: string;
};

const gap = 1;
const { phone } = deviceSpecs;
const landscapeStepX = phone.bodyHeight + gap;
const landscapeStepY = phone.bodyWidth + gap;
const portraitStepX = phone.bodyWidth + gap;
const portraitStepY = phone.bodyHeight + gap;

const place = (
  id: string,
  kind: DeviceKind,
  position: { rotated: boolean; x: number; y: number },
): PlacedDevice => ({ id, kind, ...position });

export const layoutPresets: LayoutPreset[] = [
  {
    devices: [
      place("p1", "phone", { rotated: true, x: 0, y: 0 }),
      place("p2", "phone", { rotated: true, x: landscapeStepX, y: 0 }),
      place("p3", "phone", { rotated: true, x: 0, y: landscapeStepY }),
      place("p4", "phone", { rotated: true, x: landscapeStepX, y: landscapeStepY }),
      place("p5", "phone", { rotated: true, x: 0, y: landscapeStepY * 2 }),
    ],
    id: "l-shape",
    label: "L shape (5 phones)",
  },
  {
    devices: [
      place("p1", "phone", { rotated: true, x: 0, y: 0 }),
      place("p2", "phone", { rotated: true, x: 0, y: landscapeStepY }),
      place("p3", "phone", { rotated: true, x: 0, y: landscapeStepY * 2 }),
      place("t1", "tablet", { rotated: false, x: landscapeStepX, y: 0 }),
    ],
    id: "column-tablet",
    label: "3 stacked phones + tablet",
  },
  {
    devices: [
      place("p1", "phone", { rotated: false, x: 0, y: 0 }),
      place("p2", "phone", { rotated: false, x: portraitStepX, y: 0 }),
      place("p3", "phone", { rotated: false, x: portraitStepX * 2, y: 0 }),
      place("p4", "phone", { rotated: false, x: portraitStepX * 3, y: 0 }),
    ],
    id: "row",
    label: "Row (4 phones)",
  },
  {
    devices: [
      place("p1", "phone", { rotated: true, x: 0, y: 0 }),
      place("p2", "phone", { rotated: true, x: 0, y: landscapeStepY }),
      place("p3", "phone", { rotated: true, x: 0, y: landscapeStepY * 2 }),
      place("p4", "phone", { rotated: true, x: 0, y: landscapeStepY * 3 }),
    ],
    id: "column",
    label: "Column (4 phones)",
  },
  {
    devices: [
      place("p1", "phone", { rotated: false, x: 0, y: 0 }),
      place("p2", "phone", { rotated: false, x: portraitStepX, y: portraitStepY / 2 }),
      place("p3", "phone", { rotated: false, x: portraitStepX * 2, y: portraitStepY }),
      place("p4", "phone", { rotated: false, x: portraitStepX * 3, y: portraitStepY * 1.5 }),
    ],
    id: "stairs",
    label: "Staircase (4 phones)",
  },
  {
    devices: [place("p1", "phone", { rotated: false, x: 0, y: 0 })],
    id: "single",
    label: "Single phone",
  },
];
