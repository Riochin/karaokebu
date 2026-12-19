import { hc } from "hono/client";
import { CLOSE_CODE } from "room-protocol";
import {
  EMPTY_STREAM_PLAN,
  parsePuzzleServerMessage,
  STREAM_TIMING,
  type PuzzleClientMessage,
  type PuzzleServerMessage,
  type StreamPlan,
  type TileCrop,
} from "tiling-puzzle";
import { z } from "zod";

import { openVideoCapture } from "#/pages/stream-publish/model/capture/index.ts";
import { openStreamPublisher } from "#/pages/stream-publish/model/stream-publisher/index.ts";
import {
  createTileEncoders,
  type TileEncoders,
} from "#/pages/stream-publish/model/tile-encoders.ts";
import { relayEndpoint, relayFormSchema } from "#/shared/lib/moq/index.ts";
import {
  createRealtimeSocket,
  createServerClock,
  type ConnectionStatus,
} from "#/shared/lib/realtime/index.ts";

import type { CaptureSource, Size, VideoCapture } from "#/pages/stream-publish/model/contracts.ts";

import type { AppType } from "backend";

type TrackStatus = { plan: TileCrop; fps: number; kbps: number };

type WorkStats = { kbps: number; dropped: number; avgMs: number; maxMs: number };

export type PublishSnapshot = {
  status: "idle" | "starting" | "live" | "failed";
  message: string;
  room: ConnectionStatus;
  plan: StreamPlan | null;
  source: Size | null;
  tracks: TrackStatus[];
  work: WorkStats | null;
};

const FRAME_RATE = 30;

const startFormSchema = z.discriminatedUnion("source", [
  relayFormSchema.extend({ source: z.literal("pattern") }),
  relayFormSchema.extend({ source: z.literal("screen") }),
  relayFormSchema.extend({
    source: z.literal("whep"),
    whepToken: z.string().trim().max(2048),
    whepUrl: z.url({ protocol: /^https$/ }).max(2048),
  }),
]);

type Session = { capture: VideoCapture; encoders: TileEncoders; stop: () => void };

const describeError = (error: unknown) =>
  error instanceof Error ? `${error.name}: ${error.message}` : String(error);

export const createPublishController = (roomId: string) => {
  const secretKey = `karaokebu:puzzle-publisher:${roomId}`;
  const secret = localStorage.getItem(secretKey) ?? crypto.randomUUID();
  localStorage.setItem(secretKey, secret);
  const listeners = new Set<() => void>();
  const clock = createServerClock();
  let snapshot: PublishSnapshot = {
    message: "",
    plan: null,
    room: "connecting",
    source: null,
    status: "idle",
    tracks: [],
    work: null,
  };
  let session: Session | null = null;
  let disconnect: (() => void) | null = null;

  const update = (patch: Partial<PublishSnapshot>) => {
    snapshot = { ...snapshot, ...patch };
    for (const listener of listeners) {
      listener();
    }
  };

  const stop = (status: PublishSnapshot["status"] = "idle", message = "") => {
    session?.stop();
    session = null;
    update({ message, status, tracks: [], work: null });
  };

  const follow = (current: Session, plan: StreamPlan) => {
    current.encoders.prepare(plan).catch((error: unknown) => {
      console.error("Failed to prepare the new crop plan", error);
      if (session === current) {
        stop(
          "failed",
          `Could not switch to layout ${plan.layoutVersion} (${describeError(error)})`,
        );
      }
    });
  };

  const handleMessage = (message: PuzzleServerMessage) => {
    if (message.type === "pong") {
      clock.receive(message);
      return;
    }
    if (message.type !== "plan" || message.layoutVersion === snapshot.plan?.layoutVersion) {
      return;
    }
    const { type: _type, ...plan } = message;
    update({ plan });
    if (session) {
      follow(session, plan);
    }
  };

  const connect = () => {
    const puzzleSocket = createRealtimeSocket<PuzzleServerMessage, PuzzleClientMessage>({
      closeCodes: CLOSE_CODE,
      onMessage: handleMessage,
      onOpen: () => {
        puzzleSocket.send({ role: "publisher", secret, type: "hello" });
        clock.burst();
      },
      onStatus: (room) => {
        update({ room });
      },
      parse: parsePuzzleServerMessage,
      url: () =>
        hc<AppType>(window.location.origin).api.puzzles[":roomId"].ws.$url({ param: { roomId } }),
    });
    const stopClock = clock.start((t0) => {
      puzzleSocket.send({ t0, type: "ping" });
    });
    disconnect = () => {
      disconnect = null;
      stopClock();
      puzzleSocket.dispose();
    };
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
        streamId: roomId,
        url: relayEndpoint(input.data),
      });
      cleanups.push(publisher.close);

      const counts = new Map<string, { bytes: number; frames: number }>();
      const work = { dropped: 0, maxMs: 0, ticks: 0, totalMs: 0 };
      const encoders = createTileEncoders({
        frameRate: FRAME_RATE,
        onError: (track, error) => {
          console.error(`Publishing ${track} failed`, error);
          stop("failed", `${track} stopped (${describeError(error)})`);
        },
        onFrame: (track, frame) => {
          publisher.publish(track, frame);
          const count = counts.get(track);
          if (count) {
            count.frames++;
            count.bytes += frame.data.byteLength;
          }
        },
        onSwitch: (crops) => {
          publisher.setTracks(crops.map((crop) => crop.track));
          counts.clear();
          for (const crop of crops) {
            counts.set(crop.track, { bytes: 0, frames: 0 });
          }
          update({ tracks: crops.map((plan) => ({ fps: 0, kbps: 0, plan })) });
        },
        source: capture.size,
      });
      cleanups.push(encoders.close);

      let lastGroup = -1;
      let lastCapturedAt = 0;
      const ticker = setInterval(() => {
        const startedAt = performance.now();
        const capturedAt = Math.max(clock.now(), lastCapturedAt + 1);
        lastCapturedAt = capturedAt;
        capture.draw(capturedAt);
        const group = Math.floor(capturedAt / STREAM_TIMING.groupMs);
        const keyFrame = group !== lastGroup;
        lastGroup = group;
        work.dropped += encoders.encode({ capturedAt, image: capture.image, keyFrame });
        const spentMs = performance.now() - startedAt;
        work.ticks++;
        work.totalMs += spentMs;
        work.maxMs = Math.max(work.maxMs, spentMs);
      }, 1000 / FRAME_RATE);
      cleanups.push(() => {
        clearInterval(ticker);
      });

      const reporter = setInterval(() => {
        const tracks = encoders.activeCrops().map((plan) => {
          const count = counts.get(plan.track) ?? { bytes: 0, frames: 0 };
          return { fps: count.frames, kbps: (count.bytes * 8) / 1000, plan };
        });
        update({
          tracks,
          work: {
            avgMs: work.ticks > 0 ? work.totalMs / work.ticks : 0,
            dropped: work.dropped,
            kbps: tracks.reduce((sum, track) => sum + track.kbps, 0),
            maxMs: work.maxMs,
          },
        });
        for (const count of counts.values()) {
          count.bytes = 0;
          count.frames = 0;
        }
        Object.assign(work, { maxMs: 0, ticks: 0, totalMs: 0 });
      }, 1000);
      cleanups.push(() => {
        clearInterval(reporter);
      });

      session = { capture, encoders, stop: close };
      update({ source: capture.size, status: "live", tracks: [], work: null });
      follow(session, snapshot.plan ?? EMPTY_STREAM_PLAN);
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
        const { capture, encoders } = session;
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
        for (const { source, track } of encoders.activeCrops()) {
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
      if (!disconnect) {
        connect();
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          stop();
          disconnect?.();
        }
      };
    },
  };
};

export type PublishController = ReturnType<typeof createPublishController>;
