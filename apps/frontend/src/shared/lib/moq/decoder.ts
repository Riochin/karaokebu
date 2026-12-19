import type { DecoderSetup, StreamFrame } from "#/shared/lib/moq/stream-frame.ts";

const MAX_DECODE_QUEUE = 30;

const sameSetup = (a: DecoderSetup | null, b: DecoderSetup) =>
  a?.codec === b.codec && a.codedWidth === b.codedWidth && a.codedHeight === b.codedHeight;

export const openFrameDecoder = (onError: (error: unknown) => void) => {
  let latest: VideoFrame | null = null;
  let setup: DecoderSetup | null = null;
  let waitingForKey = true;
  const counts = { decoded: 0, delaySum: 0, dropped: 0 };
  const decoder = new VideoDecoder({
    error: onError,
    output: (frame) => {
      latest?.close();
      latest = frame;
      counts.decoded++;
      counts.delaySum += Date.now() - frame.timestamp / 1000;
    },
  });

  return {
    close: () => {
      latest?.close();
      latest = null;
      if (decoder.state !== "closed") {
        decoder.close();
      }
    },
    decode: ({ capturedAt, data, setup: frameSetup }: StreamFrame) => {
      if (frameSetup && !sameSetup(setup, frameSetup)) {
        decoder.configure({
          ...frameSetup,
          hardwareAcceleration: "prefer-hardware",
          optimizeForLatency: true,
        });
        setup = frameSetup;
      }
      const key = frameSetup !== null;
      if (!setup || (!key && (waitingForKey || decoder.decodeQueueSize > MAX_DECODE_QUEUE))) {
        waitingForKey = true;
        counts.dropped++;
        return;
      }
      waitingForKey = false;
      decoder.decode(
        new EncodedVideoChunk({
          data,
          timestamp: Math.round(capturedAt * 1000),
          type: key ? "key" : "delta",
        }),
      );
    },
    latest: () => latest,
    takeCounts: () => {
      const taken = { ...counts };
      counts.decoded = 0;
      counts.delaySum = 0;
      return taken;
    },
  };
};

export type FrameDecoder = ReturnType<typeof openFrameDecoder>;
