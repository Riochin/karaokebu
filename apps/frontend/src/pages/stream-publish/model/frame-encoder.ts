import type { Size } from "#/pages/stream-publish/model/output-size.ts";
import type { DecoderSetup, StreamFrame } from "#/pages/stream-publish/model/stream-frame.ts";

type FrameEncoderOptions = {
  output: Size;
  frameRate: number;
  onFrame: (frame: StreamFrame, key: boolean) => void;
  onError: (error: unknown) => void;
};

type EncodeInput = { image: CanvasImageSource; capturedAt: number; keyFrame: boolean };

const MAX_ENCODE_QUEUE = 2;

const encoderConfig = (output: Size, frameRate: number): VideoEncoderConfig => ({
  avc: { format: "annexb" },
  bitrate: Math.round(output.width * output.height * frameRate * 0.08),
  codec: "avc1.42e01f",
  framerate: frameRate,
  hardwareAcceleration: "prefer-hardware",
  height: output.height,
  latencyMode: "realtime",
  width: output.width,
});

export const isEncoderSupported = async (output: Size, frameRate: number) => {
  const support = await VideoEncoder.isConfigSupported(encoderConfig(output, frameRate));
  return support.supported === true;
};

export const createFrameEncoder = ({
  output,
  frameRate,
  onFrame,
  onError,
}: FrameEncoderOptions) => {
  const ctx = new OffscreenCanvas(output.width, output.height).getContext("2d");
  if (!ctx) {
    throw new Error("canvas を用意できませんでした");
  }
  let setup: DecoderSetup | null = null;
  const encoder = new VideoEncoder({
    error: onError,
    output: (chunk, metadata) => {
      const config = metadata?.decoderConfig;
      if (config) {
        setup = {
          codec: config.codec,
          codedHeight: config.codedHeight ?? output.height,
          codedWidth: config.codedWidth ?? output.width,
        };
      }
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      const key = chunk.type === "key";
      onFrame({ capturedAt: chunk.timestamp / 1000, data, setup: key ? setup : null }, key);
    },
  });
  encoder.configure(encoderConfig(output, frameRate));

  return {
    close: () => {
      if (encoder.state !== "closed") {
        encoder.close();
      }
    },
    encode: ({ image, capturedAt, keyFrame }: EncodeInput) => {
      if (!keyFrame && encoder.encodeQueueSize > MAX_ENCODE_QUEUE) {
        return false;
      }
      ctx.drawImage(image, 0, 0, output.width, output.height);
      const frame = new VideoFrame(ctx.canvas, { timestamp: Math.round(capturedAt * 1000) });
      encoder.encode(frame, { keyFrame });
      frame.close();
      return true;
    },
  };
};
