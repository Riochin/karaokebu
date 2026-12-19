import { hc } from "hono/client";
import { EMPTY_STREAM_PLAN, STREAM_TIMING, type StreamPlan, type TileCrop } from "tiling-puzzle";
import {
  CLOSE_CODE,
  parsePuzzleServerMessage,
  type PuzzleClientMessage,
  type PuzzleServerMessage,
} from "websocket-contract";
import { z } from "zod";

import { openVideoCapture } from "#/features/publish-stream/model/capture/index.ts";
import { openStreamPublisher } from "#/features/publish-stream/model/stream-publisher/index.ts";
import {
  createTileEncoders,
  type TileEncoders,
} from "#/features/publish-stream/model/tile-encoders.ts";
import {
  createRealtimeSocket,
  createServerClock,
  type ConnectionStatus,
} from "#/shared/lib/realtime/index.ts";

import type { CaptureKind, Size, VideoCapture } from "#/features/publish-stream/model/contracts.ts";

import type { AppType } from "backend";

export type PublishSnapshot = {
  status: "idle" | "starting" | "live" | "failed";
  message: string;
  room: ConnectionStatus;
  plan: StreamPlan | null;
  relayUrl: string | null;
  source: Size | null;
  kind: CaptureKind | null;
  paused: boolean;
  crops: readonly TileCrop[];
};

const FRAME_RATE = 60;

const startFormSchema = z.object({ source: z.enum(["camera", "file"]) });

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
    crops: [],
    kind: null,
    message: "",
    paused: false,
    plan: null,
    relayUrl: null,
    room: "connecting",
    source: null,
    status: "idle",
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
    update({ crops: [], kind: null, message, paused: false, status });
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
    if (message.type !== "plan") {
      return;
    }
    const { type: _type, relayUrl, ...plan } = message;
    if (relayUrl !== snapshot.relayUrl) {
      update({ relayUrl });
    }
    if (plan.layoutVersion === snapshot.plan?.layoutVersion) {
      return;
    }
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
      return "Choose a source video";
    }
    const file = form.get("file");
    const source =
      input.data.source === "file"
        ? file instanceof File && file.type.startsWith("video/")
          ? { file, kind: "file" as const }
          : null
        : { kind: input.data.source };
    if (!source) {
      return "Choose a video file";
    }
    const { relayUrl } = snapshot;
    if (!relayUrl) {
      return "The relay is not set up on this server";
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
      const capture = await openVideoCapture(source, FRAME_RATE);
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
        url: new URL(relayUrl),
      });
      cleanups.push(publisher.close);

      const encoders = createTileEncoders({
        frameRate: FRAME_RATE,
        onError: (track, error) => {
          console.error(`Publishing ${track} failed`, error);
          stop("failed", `${track} stopped (${describeError(error)})`);
        },
        onFrame: publisher.publish,
        onSwitch: (crops) => {
          publisher.setTracks(crops.map((crop) => crop.track));
          update({ crops });
        },
        source: capture.size,
      });
      cleanups.push(encoders.close);

      let lastGroup = -1;
      let lastCapturedAt = 0;
      const ticker = setInterval(() => {
        const capturedAt = Math.max(clock.now(), lastCapturedAt + 1);
        lastCapturedAt = capturedAt;
        const group = Math.floor(capturedAt / STREAM_TIMING.groupMs);
        const keyFrame = group !== lastGroup;
        lastGroup = group;
        encoders.encode({ capturedAt, image: capture.image, keyFrame });
      }, 1000 / FRAME_RATE);
      cleanups.push(() => {
        clearInterval(ticker);
      });

      session = { capture, encoders, stop: close };
      update({ crops: [], kind: source.kind, paused: false, source: capture.size, status: "live" });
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
    attachSourcePreview: (canvas: HTMLCanvasElement) => {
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
    restartPlayback: () => {
      session?.capture.playback?.restart();
    },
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
    togglePlayback: () => {
      const playback = session?.capture.playback;
      playback?.toggle();
      update({ paused: playback?.paused() ?? false });
    },
  };
};

export type PublishController = ReturnType<typeof createPublishController>;
