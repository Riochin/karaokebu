import { z } from "zod";

import {
  createFrameEncoder,
  isEncoderSupported,
} from "#/pages/stream-publish/model/frame-encoder.ts";
import { fitOutput, type Size } from "#/pages/stream-publish/model/output-size.ts";
import { openRelayTrack } from "#/pages/stream-publish/model/relay-track.ts";
import { encodeStreamFrame } from "#/pages/stream-publish/model/stream-frame.ts";
import { openVideoSource, type VideoSource } from "#/pages/stream-publish/model/video-source.ts";

type EncodeStats = { frames: number; dropped: number; kbps: number };

export type PublisherSnapshot = {
  status: "idle" | "starting" | "live" | "failed";
  message: string;
  source: Size | null;
  output: Size | null;
  stats: EncodeStats | null;
};

const FRAME_RATE = 30;
const GROUP_MS = 1000;

const startFormSchema = z.object({
  relayUrl: z.url({ protocol: /^https$/ }).max(2048),
  source: z.enum(["pattern", "screen"]),
});

type Session = { source: VideoSource; stop: () => void };

const describeError = (error: unknown) =>
  error instanceof Error ? `${error.name}: ${error.message}` : String(error);

export const createPublisher = (streamId: string) => {
  const listeners = new Set<() => void>();
  let snapshot: PublisherSnapshot = {
    message: "",
    output: null,
    source: null,
    stats: null,
    status: "idle",
  };
  let session: Session | null = null;

  const update = (patch: Partial<PublisherSnapshot>) => {
    snapshot = { ...snapshot, ...patch };
    for (const listener of listeners) {
      listener();
    }
  };

  const stop = (status: PublisherSnapshot["status"] = "idle", message = "") => {
    session?.stop();
    session = null;
    update({ message, status });
  };

  const start = async (form: FormData) => {
    const input = startFormSchema.safeParse(Object.fromEntries(form));
    if (!input.success) {
      return "relay の URL (https) を確かめてください";
    }
    stop();
    update({ message: "", status: "starting" });
    const cleanups: (() => void)[] = [];
    const close = () => {
      for (const cleanup of cleanups.toReversed()) {
        try {
          cleanup();
        } catch (error) {
          console.warn("Failed to clean up the publisher", error);
        }
      }
    };
    const isCurrent = () => session?.stop === close;
    try {
      const source = await openVideoSource(input.data.source, FRAME_RATE);
      cleanups.push(source.stop);
      const output = fitOutput(source.size);
      if (!(await isEncoderSupported(output, FRAME_RATE))) {
        throw new Error("この大きさでは H.264 のエンコーダーを作れません");
      }

      const relay = await openRelayTrack({
        onClosed: (error) => {
          if (isCurrent()) {
            stop(
              "failed",
              `relay との接続が切れました${error ? ` (${describeError(error)})` : ""}`,
            );
          }
        },
        streamId,
        url: new URL(input.data.relayUrl),
      });
      cleanups.push(relay.close);

      const stats = { bytes: 0, dropped: 0, frames: 0, reportedBytes: 0 };
      const encoder = createFrameEncoder({
        frameRate: FRAME_RATE,
        onError: (error) => {
          console.error("Publishing failed", error);
          stop("failed", `配信が止まりました (${describeError(error)})`);
        },
        onFrame: (frame, key) => {
          const payload = encodeStreamFrame(frame);
          relay.write({ capturedAt: frame.capturedAt, key, payload });
          stats.frames++;
          stats.bytes += payload.byteLength;
        },
        output,
      });
      cleanups.push(encoder.close);

      let lastGroup = -1;
      const ticker = setInterval(() => {
        const capturedAt = performance.timeOrigin + performance.now();
        source.draw(capturedAt);
        const group = Math.floor(capturedAt / GROUP_MS);
        const keyFrame = group !== lastGroup;
        lastGroup = group;
        if (!encoder.encode({ capturedAt, image: source.image, keyFrame })) {
          stats.dropped++;
        }
      }, 1000 / FRAME_RATE);
      cleanups.push(() => {
        clearInterval(ticker);
      });

      const reporter = setInterval(() => {
        const kbps = ((stats.bytes - stats.reportedBytes) * 8) / 1000;
        stats.reportedBytes = stats.bytes;
        update({ stats: { dropped: stats.dropped, frames: stats.frames, kbps } });
      }, 1000);
      cleanups.push(() => {
        clearInterval(reporter);
      });

      session = { source, stop: close };
      update({
        output,
        source: source.size,
        stats: { dropped: 0, frames: 0, kbps: 0 },
        status: "live",
      });
      return "";
    } catch (error) {
      console.error("Failed to start publishing", error);
      close();
      update({ status: "failed" });
      return `配信を始められませんでした (${describeError(error)})`;
    }
  };

  return {
    attachPreview: (canvas: HTMLCanvasElement) => {
      const ctx = canvas.getContext("2d");
      let frame = requestAnimationFrame(function loop() {
        frame = requestAnimationFrame(loop);
        if (!ctx || !session) {
          return;
        }
        const { source } = session;
        const height = Math.round((source.size.height * canvas.width) / source.size.width);
        if (canvas.height !== height) {
          canvas.height = height;
        }
        ctx.drawImage(source.image, 0, 0, canvas.width, canvas.height);
      });
      return () => {
        cancelAnimationFrame(frame);
      };
    },
    getSnapshot: () => snapshot,
    start,
    stop: () => {
      stop();
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          stop();
        }
      };
    },
  };
};

export type Publisher = ReturnType<typeof createPublisher>;
