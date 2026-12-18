import { z } from "zod";

import { openVideoCapture } from "#/pages/stream-publish/model/capture/index.ts";
import { openFrameEncoder } from "#/pages/stream-publish/model/encoder/index.ts";
import { openStreamPublisher } from "#/pages/stream-publish/model/stream-publisher/index.ts";
import { relayEndpoint, relayFormSchema } from "#/shared/lib/moq/index.ts";

import type { CaptureSource, Size, VideoCapture } from "#/pages/stream-publish/model/contracts.ts";

type EncodeStats = { frames: number; dropped: number; kbps: number };

export type PublishSnapshot = {
  status: "idle" | "starting" | "live" | "failed";
  message: string;
  source: Size | null;
  output: Size | null;
  stats: EncodeStats | null;
};

const FRAME_RATE = 30;
const GROUP_MS = 1000;

const startFormSchema = z.discriminatedUnion("source", [
  relayFormSchema.extend({ source: z.literal("pattern") }),
  relayFormSchema.extend({ source: z.literal("screen") }),
  relayFormSchema.extend({
    source: z.literal("whep"),
    whepToken: z.string().trim().max(2048),
    whepUrl: z.url({ protocol: /^https$/ }).max(2048),
  }),
]);

type Session = { capture: VideoCapture; stop: () => void };

const describeError = (error: unknown) =>
  error instanceof Error ? `${error.name}: ${error.message}` : String(error);

export const createPublishController = (streamId: string) => {
  const listeners = new Set<() => void>();
  let snapshot: PublishSnapshot = {
    message: "",
    output: null,
    source: null,
    stats: null,
    status: "idle",
  };
  let session: Session | null = null;

  const update = (patch: Partial<PublishSnapshot>) => {
    snapshot = { ...snapshot, ...patch };
    for (const listener of listeners) {
      listener();
    }
  };

  const stop = (status: PublishSnapshot["status"] = "idle", message = "") => {
    session?.stop();
    session = null;
    update({ message, status });
  };

  const start = async (form: FormData) => {
    const input = startFormSchema.safeParse(Object.fromEntries(form));
    if (!input.success) {
      return input.error.issues.some((issue) => issue.path[0] === "whepUrl")
        ? "Check the WHEP URL (https)"
        : "Check the relay URL (https)";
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
      const { data } = input;
      const source: CaptureSource =
        data.source === "whep"
          ? { kind: "whep", token: data.whepToken, url: new URL(data.whepUrl) }
          : { kind: data.source };
      const capture = await openVideoCapture(source, {
        frameRate: FRAME_RATE,
        onEnded: () => {
          if (isCurrent()) {
            stop("failed", "The source video ended");
          }
        },
      });
      cleanups.push(capture.stop);

      const publisher = await openStreamPublisher({
        onClosed: (error) => {
          if (isCurrent()) {
            stop(
              "failed",
              `Lost the connection to the relay${error ? ` (${describeError(error)})` : ""}`,
            );
          }
        },
        streamId,
        url: relayEndpoint(input.data),
      });
      cleanups.push(publisher.close);

      const stats = { bytes: 0, dropped: 0, frames: 0, reportedBytes: 0 };
      const encoder = await openFrameEncoder({
        frameRate: FRAME_RATE,
        onError: (error) => {
          console.error("Publishing failed", error);
          stop("failed", `The stream stopped (${describeError(error)})`);
        },
        onFrame: (frame) => {
          publisher.publish(frame);
          stats.frames++;
          stats.bytes += frame.data.byteLength;
        },
        source: capture.size,
      });
      cleanups.push(encoder.close);

      let lastGroup = -1;
      const ticker = setInterval(() => {
        const capturedAt = performance.timeOrigin + performance.now();
        capture.draw(capturedAt);
        const group = Math.floor(capturedAt / GROUP_MS);
        const keyFrame = group !== lastGroup;
        lastGroup = group;
        if (!encoder.encode({ capturedAt, image: capture.image, keyFrame })) {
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

      session = { capture, stop: close };
      update({
        output: encoder.output,
        source: capture.size,
        stats: { dropped: 0, frames: 0, kbps: 0 },
        status: "live",
      });
      return "";
    } catch (error) {
      console.error("Failed to start publishing", error);
      close();
      update({ status: "failed" });
      return `Could not start the stream (${describeError(error)})`;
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
        const { capture } = session;
        const height = Math.round((capture.size.height * canvas.width) / capture.size.width);
        if (canvas.height !== height) {
          canvas.height = height;
        }
        ctx.drawImage(capture.image, 0, 0, canvas.width, canvas.height);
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

export type PublishController = ReturnType<typeof createPublishController>;
