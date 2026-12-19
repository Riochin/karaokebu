import type {
  EncodedFrame,
  FrameEncoder,
  Size,
} from "#/features/publish-stream/model/contracts.ts";
import type { DecoderSetup } from "#/shared/lib/moq/index.ts";

import type { TileCrop } from "tiling-puzzle";

type FrameEncoderOptions = {
  plan: TileCrop;
  frameRate: number;
  onFrame: (frame: EncodedFrame) => void;
  onError: (error: unknown) => void;
};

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

export const openFrameEncoder = async ({
  plan: { source, output },
  frameRate,
  onFrame,
  onError,
}: FrameEncoderOptions): Promise<FrameEncoder> => {
  const config = encoderConfig(output, frameRate);
  const support = await VideoEncoder.isConfigSupported(config);
  if (support.supported !== true) {
    throw new Error("Cannot create an H.264 encoder at this size");
  }
  const ctx = new OffscreenCanvas(output.width, output.height).getContext("2d");
  if (!ctx) {
    throw new Error("Could not set up the canvas");
  }
  let setup: DecoderSetup | null = null;
  const encoder = new VideoEncoder({
    error: onError,
    output: (chunk, metadata) => {
      const decoderConfig = metadata?.decoderConfig;
      if (decoderConfig) {
        setup = {
          codec: decoderConfig.codec,
          codedHeight: decoderConfig.codedHeight ?? output.height,
          codedWidth: decoderConfig.codedWidth ?? output.width,
        };
      }
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      const key = chunk.type === "key";
      onFrame({ capturedAt: chunk.timestamp / 1000, data, key, setup: key ? setup : null });
    },
  });
  encoder.configure(config);

  return {
    close: () => {
      if (encoder.state !== "closed") {
        encoder.close();
      }
    },
    encode: ({ image, capturedAt, keyFrame }) => {
      if (!keyFrame && encoder.encodeQueueSize > MAX_ENCODE_QUEUE) {
        return false;
      }
      ctx.drawImage(
        image,
        source.x,
        source.y,
        source.width,
        source.height,
        0,
        0,
        output.width,
        output.height,
      );
      const frame = new VideoFrame(ctx.canvas, { timestamp: Math.round(capturedAt * 1000) });
      encoder.encode(frame, { keyFrame });
      frame.close();
      return true;
    },
  };
};
