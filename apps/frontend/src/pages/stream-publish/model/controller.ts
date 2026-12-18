import { z } from "zod";

import { openVideoCapture } from "#/pages/stream-publish/model/capture/index.ts";
import { openFrameEncoder } from "#/pages/stream-publish/model/encoder/index.ts";
import { openStreamPublisher } from "#/pages/stream-publish/model/stream-publisher/index.ts";
import { planTracks } from "#/pages/stream-publish/model/track-plans.ts";
import { relayEndpoint, relayFormSchema } from "#/shared/lib/moq/index.ts";

import type {
  CaptureSource,
  Size,
  TrackPlan,
  VideoCapture,
} from "#/pages/stream-publish/model/contracts.ts";

type TrackStatus = { plan: TrackPlan; fps: number; kbps: number };

type WorkStats = { kbps: number; dropped: number; avgMs: number; maxMs: number };

export type PublishSnapshot = {
  status: "idle" | "starting" | "live" | "failed";
  message: string;
  source: Size | null;
  tracks: TrackStatus[];
  work: WorkStats | null;
};

const FRAME_RATE = 30;
const GROUP_MS = 1000;

const publishFormSchema = relayFormSchema.extend({ layout: z.string().max(32) });

const startFormSchema = z.discriminatedUnion("source", [
  publishFormSchema.extend({ source: z.literal("pattern") }),
  publishFormSchema.extend({ source: z.literal("screen") }),
  publishFormSchema.extend({
    source: z.literal("whep"),
    whepToken: z.string().trim().max(2048),
    whepUrl: z.url({ protocol: /^https$/ }).max(2048),
  }),
]);

type Session = { capture: VideoCapture; plans: TrackPlan[]; stop: () => void };

const describeError = (error: unknown) =>
  error instanceof Error ? `${error.name}: ${error.message}` : String(error);

export const createPublishController = (streamId: string) => {
  const listeners = new Set<() => void>();
  let snapshot: PublishSnapshot = {
    message: "",
    source: null,
    status: "idle",
    tracks: [],
    work: null,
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

      const plans = planTracks(input.data.layout, capture.size);
      if (!plans) {
        close();
        update({ status: "idle" });
        return "Pick a crop layout again";
      }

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
        tracks: plans.map((plan) => plan.track),
        url: relayEndpoint(input.data),
      });
      cleanups.push(publisher.close);

      const counts = plans.map(() => ({ bytes: 0, frames: 0 }));
      const work = { dropped: 0, maxMs: 0, ticks: 0, totalMs: 0 };
      const encoders = await Promise.all(
        plans.map(async (plan, index) => {
          const encoder = await openFrameEncoder({
            frameRate: FRAME_RATE,
            onError: (error) => {
              console.error(`Publishing ${plan.track} failed`, error);
              stop("failed", `${plan.track} stopped (${describeError(error)})`);
            },
            onFrame: (frame) => {
              publisher.publish(plan.track, frame);
              counts[index].frames++;
              counts[index].bytes += frame.data.byteLength;
            },
            plan,
          });
          return encoder;
        }),
      );
      for (const encoder of encoders) {
        cleanups.push(encoder.close);
      }

      let lastGroup = -1;
      const ticker = setInterval(() => {
        const startedAt = performance.now();
        const capturedAt = performance.timeOrigin + startedAt;
        capture.draw(capturedAt);
        const group = Math.floor(capturedAt / GROUP_MS);
        const keyFrame = group !== lastGroup;
        lastGroup = group;
        for (const encoder of encoders) {
          if (!encoder.encode({ capturedAt, image: capture.image, keyFrame })) {
            work.dropped++;
          }
        }
        const spentMs = performance.now() - startedAt;
        work.ticks++;
        work.totalMs += spentMs;
        work.maxMs = Math.max(work.maxMs, spentMs);
      }, 1000 / FRAME_RATE);
      cleanups.push(() => {
        clearInterval(ticker);
      });

      const reporter = setInterval(() => {
        const tracks = plans.map((plan, index) => ({
          fps: counts[index].frames,
          kbps: (counts[index].bytes * 8) / 1000,
          plan,
        }));
        update({
          tracks,
          work: {
            avgMs: work.ticks > 0 ? work.totalMs / work.ticks : 0,
            dropped: work.dropped,
            kbps: tracks.reduce((sum, track) => sum + track.kbps, 0),
            maxMs: work.maxMs,
          },
        });
        for (const count of counts) {
          count.bytes = 0;
          count.frames = 0;
        }
        Object.assign(work, { maxMs: 0, ticks: 0, totalMs: 0 });
      }, 1000);
      cleanups.push(() => {
        clearInterval(reporter);
      });

      session = { capture, plans, stop: close };
      update({
        source: capture.size,
        status: "live",
        tracks: plans.map((plan) => ({ fps: 0, kbps: 0, plan })),
        work: null,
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
        const { capture, plans } = session;
        const scale = canvas.width / capture.size.width;
        const height = Math.round(capture.size.height * scale);
        if (canvas.height !== height) {
          canvas.height = height;
        }
        ctx.drawImage(capture.image, 0, 0, canvas.width, canvas.height);
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#ffb547";
        ctx.fillStyle = "#ffb547";
        ctx.font = "700 14px ui-monospace, monospace";
        ctx.textBaseline = "top";
        for (const { source, track } of plans) {
          ctx.strokeRect(
            source.x * scale,
            source.y * scale,
            source.width * scale,
            source.height * scale,
          );
          ctx.fillText(track, source.x * scale + 4, source.y * scale + 4);
        }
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
