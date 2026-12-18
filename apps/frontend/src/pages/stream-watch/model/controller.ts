import {
  openFrameDecoder,
  openStreamSubscriber,
  relayEndpoint,
  relayFormSchema,
  type FrameDecoder,
} from "#/shared/lib/moq/index.ts";

type WatchStats = { fps: number; delayMs: number | null; dropped: number };

export type WatchSnapshot = {
  status: "idle" | "connecting" | "waiting" | "live" | "failed";
  message: string;
  resolution: { width: number; height: number } | null;
  stats: WatchStats | null;
};

const describeError = (error: unknown) =>
  error instanceof Error ? `${error.name}: ${error.message}` : String(error);

type Session = { decoder: FrameDecoder; stop: () => void };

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
        const { decoded, dropped, delaySum } = decoder.takeCounts();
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
