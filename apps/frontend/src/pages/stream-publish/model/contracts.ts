export type Size = { width: number; height: number };

export type CaptureKind = "pattern" | "screen";

export type VideoCapture = {
  size: Size;
  image: CanvasImageSource;
  draw: (capturedAt: number) => void;
  stop: () => void;
};

type EncodeRequest = { image: CanvasImageSource; capturedAt: number; keyFrame: boolean };

export type DecoderSetup = { codec: string; codedWidth: number; codedHeight: number };

export type EncodedFrame = {
  capturedAt: number;
  data: Uint8Array;
  key: boolean;
  setup: DecoderSetup | null;
};

export type FrameEncoder = {
  output: Size;
  encode: (request: EncodeRequest) => boolean;
  close: () => void;
};

export type StreamPublisher = {
  publish: (frame: EncodedFrame) => void;
  close: () => void;
};
