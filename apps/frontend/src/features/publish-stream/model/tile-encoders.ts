import { planCrops, type StreamPlan, type TileCrop } from "tiling-puzzle";

import { openFrameEncoder } from "#/features/publish-stream/model/encoder/index.ts";

import type {
  EncodedFrame,
  FrameEncoder,
  Size,
} from "#/features/publish-stream/model/contracts.ts";

type Layout = {
  switchAt: number;
  crops: TileCrop[];
  encoders: FrameEncoder[] | null;
};

type TileEncodersOptions = {
  source: Size;
  frameRate: number;
  onFrame: (track: string, frame: EncodedFrame) => void;
  onSwitch: (crops: readonly TileCrop[]) => void;
  onError: (track: string, error: unknown) => void;
};

type EncodeRequest = { image: CanvasImageSource; capturedAt: number; keyFrame: boolean };

const closeEncoders = (encoders: readonly FrameEncoder[] | null) => {
  for (const encoder of encoders ?? []) {
    encoder.close();
  }
};

export const createTileEncoders = ({
  source,
  frameRate,
  onFrame,
  onSwitch,
  onError,
}: TileEncodersOptions) => {
  let active: Layout | null = null;
  let pending: Layout | null = null;

  return {
    activeCrops: () => active?.crops ?? [],
    close: () => {
      closeEncoders(active?.encoders ?? null);
      closeEncoders(pending?.encoders ?? null);
      active = null;
      pending = null;
    },
    encode: ({ image, capturedAt, keyFrame }: EncodeRequest) => {
      const switching = pending?.encoders && capturedAt >= pending.switchAt ? pending : null;
      if (switching) {
        closeEncoders(active?.encoders ?? null);
        active = switching;
        pending = null;
        onSwitch(switching.crops);
      }
      let dropped = 0;
      for (const encoder of active?.encoders ?? []) {
        if (!encoder.encode({ capturedAt, image, keyFrame: keyFrame || switching !== null })) {
          dropped++;
        }
      }
      return dropped;
    },
    prepare: async ({ switchAt, tiles }: StreamPlan) => {
      const layout: Layout = { crops: planCrops(source, tiles), encoders: null, switchAt };
      closeEncoders(pending?.encoders ?? null);
      pending = layout;
      const opened = await Promise.allSettled(
        layout.crops.map(async (crop) => {
          const encoder = await openFrameEncoder({
            frameRate,
            onError: (error) => {
              onError(crop.track, error);
            },
            onFrame: (frame) => {
              if (active === layout) {
                onFrame(crop.track, frame);
              }
            },
            plan: crop,
          });
          return encoder;
        }),
      );
      const encoders = opened.flatMap((result) =>
        result.status === "fulfilled" ? [result.value] : [],
      );
      const failure = opened.find((result) => result.status === "rejected");
      if (failure || pending !== layout) {
        closeEncoders(encoders);
        if (failure) {
          throw failure.reason;
        }
        return;
      }
      layout.encoders = encoders;
    },
  };
};

export type TileEncoders = ReturnType<typeof createTileEncoders>;
