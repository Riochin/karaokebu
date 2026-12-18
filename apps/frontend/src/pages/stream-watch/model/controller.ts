import { openStreamSubscriber } from "#/pages/stream-watch/model/stream-subscriber.ts";
import {
  relayEndpoint,
  relayFormSchema,
  type DecoderSetup,
  type StreamFrame,
} from "#/shared/lib/moq/index.ts";

type WatchStats = { fps: number; delayMs: number | null; dropped: number };

export type WatchSnapshot = {
  status: "idle" | "connecting" | "waiting" | "live" | "failed";
  message: string;
  resolution: { width: number; height: number } | null;
  stats: WatchStats | null;
};

const MAX_DECODE_QUEUE = 4;

const describeError = (error: unknown) =>
  error instanceof Error ? `${error.name}: ${error.message}` : String(error);

const sameSetup = (a: DecoderSetup | null, b: DecoderSetup) =>
  a?.codec === b.codec && a.codedWidth === b.codedWidth && a.codedHeight === b.codedHeight;

const openFrameDecoder = (onError: (error: unknown) => void) => {
  let latest: VideoFrame | null = null;
  let setup: DecoderSetup | null = null;
  let waitingForKey = true;
  const counts = { decoded: 0, delaySum: 0, dropped: 0, receivedDelta: 0, receivedKey: 0 };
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
      if (key) {
        counts.receivedKey++;
      } else {
        counts.receivedDelta++;
      }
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
      const taken = { ...counts, queue: decoder.decodeQueueSize, state: decoder.state };
      counts.decoded = 0;
      counts.delaySum = 0;
      counts.receivedKey = 0;
      counts.receivedDelta = 0;
      return taken;
    },
  };
};

type Session = { decoder: ReturnType<typeof openFrameDecoder>; stop: () => void };

export const createWatchController = (streamId: string, track: string) => {
  const listeners = new Set<() => void>();
  let snapshot: WatchSnapshot = { message: "", resolution: null, stats: null, status: "idle" };
  let session: Session | null = null;

  const update = (patch: Partial<WatchSnapshot>) => {
    snapshot = { ...snapshot, ...patch };
    for (const listener of listeners) {
      listener();
    }
  };

  const stop = (status: WatchSnapshot["status"] = "idle", message = "") => {
    session?.stop();
    session = null;
    update({ message, resolution: null, stats: null, status });
  };

  const start = async (form: FormData) => {
    const input = relayFormSchema.safeParse(Object.fromEntries(form));
    if (!input.success) {
      return "Check the relay URL (https)";
    }
    stop();
    update({ status: "connecting" });
    const cleanups: (() => void)[] = [];
    const close = () => {
      for (const cleanup of cleanups.splice(0).toReversed()) {
        cleanup();
      }
    };
    const isCurrent = () => session?.stop === close;
    const decoder = openFrameDecoder((error) => {
      console.error("Decoding failed", error);
      if (isCurrent()) {
        stop("failed", `The video can no longer be shown (${describeError(error)})`);
      }
    });
    cleanups.push(decoder.close);
    session = { decoder, stop: close };
    try {
      const subscriber = await openStreamSubscriber({
        onClosed: (error) => {
          if (isCurrent()) {
            stop(
              "failed",
              `The relay connection was lost${error ? ` (${describeError(error)})` : ""}`,
            );
          }
        },
        onFrame: (frame) => {
          decoder.decode(frame);
          if (frame.setup && snapshot.status !== "live") {
            update({
              resolution: { height: frame.setup.codedHeight, width: frame.setup.codedWidth },
              status: "live",
            });
          }
        },
        streamId,
        track,
        url: relayEndpoint(input.data),
      });
      cleanups.push(subscriber.close);
      if (!isCurrent()) {
        close();
        return "";
      }

      const reporter = setInterval(() => {
        const { decoded, dropped, delaySum, receivedKey, receivedDelta, queue, state } =
          decoder.takeCounts();
        // oxlint-disable-next-line no-console -- Verbose のときだけ見える WebCodecs の診断
        console.debug(
          `[watch] received key=${receivedKey} delta=${receivedDelta} decoded=${decoded} dropped(total)=${dropped} decoder=${state} queue=${queue}`,
        );
        update({
          stats: { delayMs: decoded > 0 ? delaySum / decoded : null, dropped, fps: decoded },
        });
      }, 1000);
      cleanups.push(() => {
        clearInterval(reporter);
      });

      if (snapshot.status === "connecting") {
        update({ status: "waiting" });
      }
      return "";
    } catch (error) {
      console.error("Failed to start watching", error);
      if (isCurrent()) {
        stop("failed");
      }
      return `Could not start watching (${describeError(error)})`;
    }
  };

  return {
    attachCanvas: (canvas: HTMLCanvasElement) => {
      const ctx = canvas.getContext("2d");
      let drawn: VideoFrame | null = null;
      let frame = requestAnimationFrame(function loop() {
        frame = requestAnimationFrame(loop);
        const latest = session?.decoder.latest() ?? null;
        if (!ctx || !latest || latest === drawn) {
          return;
        }
        drawn = latest;
        if (canvas.width !== latest.displayWidth || canvas.height !== latest.displayHeight) {
          canvas.width = latest.displayWidth;
          canvas.height = latest.displayHeight;
        }
        ctx.drawImage(latest, 0, 0);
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

export type WatchController = ReturnType<typeof createWatchController>;
