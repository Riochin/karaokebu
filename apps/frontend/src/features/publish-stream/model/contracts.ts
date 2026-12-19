import type { DecoderSetup } from "#/shared/lib/moq/index.ts";

export type Size = { width: number; height: number };

export type CaptureSource =
  | { kind: "pattern" | "screen" | "camera" }
  | { kind: "file"; file: File };

export type CaptureKind = CaptureSource["kind"];

type Playback = {
  toggle: () => void;
  restart: () => void;
  paused: () => boolean;
};

export type VideoCapture = {
  size: Size;
  image: CanvasImageSource;
  draw: (capturedAt: number) => void;
  stop: () => void;
  playback: Playback | null;
};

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
  setTracks: (names: readonly string[]) => void;
  publish: (track: string, frame: EncodedFrame) => void;
  close: () => void;
};
