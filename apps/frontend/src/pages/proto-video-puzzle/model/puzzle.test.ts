import { describe, expect, it } from "vitest";

import {
  computeCropRegions,
  PUZZLE_PRESETS,
  shuffleDevices,
} from "#/pages/proto-video-puzzle/model/puzzle.ts";

describe("puzzle model", () => {
  it("computes normalized crop regions inside [0, 1] for every device", () => {
    const preset = PUZZLE_PRESETS.at(0);
    expect(preset).toBeDefined();
    if (!preset) {
      return;
    }
    const crops = computeCropRegions(preset.devices);
    expect(Object.keys(crops)).toHaveLength(preset.devices.length);
    for (const crop of Object.values(crops)) {
      if (crop) {
        expect(crop.sx).toBeGreaterThanOrEqual(0);
        expect(crop.sy).toBeGreaterThanOrEqual(0);
        expect(crop.sx + crop.sw).toBeLessThanOrEqual(1.0001);
        expect(crop.sy + crop.sh).toBeLessThanOrEqual(1.0001);
      }
    }
  });

  it("shuffles device positions deterministically without losing devices", () => {
    const preset = PUZZLE_PRESETS.at(0);
    expect(preset).toBeDefined();
    if (!preset) {
      return;
    }
    const shuffled = shuffleDevices(preset.devices, { allowRotation: false, seed: 42 });
    expect(shuffled.map((d) => d.id)).toEqual(preset.devices.map((d) => d.id));
    const moved = shuffled.some(
      (device, index) =>
        device.x !== preset.devices.at(index)?.x || device.y !== preset.devices.at(index)?.y,
    );
    expect(moved).toBe(true);
  });
});
