import { fitOutput, planCrops, type CropTile } from "tiling-puzzle";

import { tileTrack, VIDEO_TRACK } from "#/shared/lib/moq/index.ts";
import { bodyRect, deviceSpecs, layoutPresets, type DeviceKind } from "#/shared/lib/tiles/index.ts";

import type { Size, TrackPlan } from "#/pages/stream-publish/model/contracts.ts";

const SCREEN_PIXELS: Record<DeviceKind, Size> = {
  phone: { height: 2556, width: 1179 },
  phoneLarge: { height: 2796, width: 1290 },
  tablet: { height: 2388, width: 1668 },
};

const WHOLE = { id: "whole", label: "No crop (one track for the whole picture)" };

const tiledPresets = layoutPresets.filter((preset) => preset.devices.length > 1);

export const cropLayouts = [
  WHOLE,
  ...tiledPresets.map(({ id, label }) => ({ id, label: `Crop for ${label}` })),
];

export const planTracks = (layoutId: string, source: Size): TrackPlan[] | null => {
  if (layoutId === WHOLE.id) {
    return [
      {
        output: fitOutput(source),
        rotation: 0,
        source: { height: source.height, width: source.width, x: 0, y: 0 },
        track: VIDEO_TRACK,
      },
    ];
  }
  const preset = tiledPresets.find((candidate) => candidate.id === layoutId);
  if (!preset) {
    return null;
  }
  const tiles = preset.devices.map((device): CropTile => {
    const spec = deviceSpecs[device.kind];
    const body = bodyRect(device);
    return {
      placement: {
        id: device.id,
        rotation: device.rotated ? 90 : 0,
        x: body.x + body.width / 2,
        y: body.y + body.height / 2,
      },
      resolution: SCREEN_PIXELS[device.kind],
      spec: {
        bodyHeightMm: spec.bodyHeight,
        bodyWidthMm: spec.bodyWidth,
        viewHeightMm: spec.screenHeight,
        viewWidthMm: spec.screenWidth,
      },
    };
  });
  return planCrops(source, tiles).map(({ id, output, rotation, source: crop }) => ({
    output,
    rotation,
    source: crop,
    track: tileTrack(id),
  }));
};
