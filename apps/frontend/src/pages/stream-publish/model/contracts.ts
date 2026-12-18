import type { DecoderSetup } from "#/shared/lib/moq/index.ts";

import type { Rect, Rotation } from "tiling-puzzle";

export type Size = { width: number; height: number };

export type CaptureSource =
  | { kind: "pattern" }
  | { kind: "screen" }
  | { kind: "whep"; url: URL; token: string };

export type VideoCapture = {
  size: Size;
  image: CanvasImageSource;
  draw: (capturedAt: number) => void;
  stop: () => void;
};

export type TrackPlan = { track: string; source: Rect; output: Size; rotation: Rotation };

type EncodeRequest = { image: CanvasImageSource; capturedAt: number; keyFrame: boolean };

export type EncodedFrame = {
  capturedAt: number;
  data: Uint8Array;
  key: boolean;
  setup: DecoderSetup | null;
};

export type FrameEncoder = {
  encode: (request: EncodeRequest) => boolean;
  close: () => void;
};

export type StreamPublisher = {
  publish: (track: string, frame: EncodedFrame) => void;
  close: () => void;
};
