import * as Moq from "@moq/net";
import { z } from "zod";

import { drawPattern } from "#/pages/stream/lib/draw-pattern.ts";
import { fitOutput, type Size } from "#/pages/stream/model/output-size.ts";
import {
  broadcastPath,
  encodeStreamFrame,
  RELAY_VERSIONS,
  VIDEO_TRACK,
  type DecoderSetup,
} from "#/pages/stream/model/stream-frame.ts";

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
const MAX_ENCODE_QUEUE = 2;
const PATTERN_SIZE = { height: 1080, width: 1920 };

const startFormSchema = z.object({
  relayUrl: z.url({ protocol: /^https$/ }).max(2048),
  source: z.enum(["pattern", "screen"]),
});

type TrackEncoder = {
  ctx: OffscreenCanvasRenderingContext2D;
  encoder: VideoEncoder;
  track: Moq.Track.Producer;
  group: Moq.Group.Producer | null;
  setup: DecoderSetup | null;
  frames: number;
  dropped: number;
  bytes: number;
  reportedBytes: number;
};

type Source = {
  image: CanvasImageSource;
  size: Size;
  draw: (now: number) => void;
  stop: () => void;
};

type Session = { source: Source; stop: () => void };

const encoderConfig = ({ width, height }: Size): VideoEncoderConfig => ({
  avc: { format: "annexb" },
  bitrate: Math.round(width * height * FRAME_RATE * 0.08),
  codec: "avc1.42e01f",
  framerate: FRAME_RATE,
  hardwareAcceleration: "prefer-hardware",
  height,
  latencyMode: "realtime",
  width,
});

const openPattern = (): Source => {
  const canvas = new OffscreenCanvas(PATTERN_SIZE.width, PATTERN_SIZE.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("canvas を用意できませんでした");
  }
  return {
    draw: (now) => {
      drawPattern(ctx, now);
    },
    image: canvas,
    size: PATTERN_SIZE,
    stop: () => {},
  };
};

const openScreen = async (): Promise<Source> => {
  const stream = await navigator.mediaDevices.getDisplayMedia({
    audio: false,
    video: { frameRate: FRAME_RATE },
  });
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;
  await video.play();
  return {
    draw: () => {},
    image: video,
    size: { height: video.videoHeight, width: video.videoWidth },
    stop: () => {
      for (const track of stream.getTracks()) {
        track.stop();
      }
      video.srcObject = null;
    },
  };
};

const openEncoder = (
  output: Size,
  broadcast: Moq.Broadcast.Producer,
  fail: (error: unknown) => void,
) => {
  const canvas = new OffscreenCanvas(output.width, output.height);
  const ctx = canvas.getContext("2d");
  const track = broadcast.createTrack(VIDEO_TRACK, {
    timescale: Moq.Time.Timescale.MILLI,
  });
  if (!ctx || !track) {
    throw new Error("映像の track を用意できませんでした");
  }
  const video: TrackEncoder = {
    bytes: 0,
    ctx,
    dropped: 0,
    encoder: new VideoEncoder({
      error: fail,
      output: (chunk, metadata) => {
        const config = metadata?.decoderConfig;
        if (config) {
          video.setup = {
            codec: config.codec,
            codedHeight: config.codedHeight ?? output.height,
            codedWidth: config.codedWidth ?? output.width,
          };
        }
        const data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        const capturedAt = chunk.timestamp / 1000;
        const key = chunk.type === "key";
        const payload = encodeStreamFrame({ capturedAt, data, setup: key ? video.setup : null });
        const timestamp = Moq.Time.Timestamp.fromMillis(capturedAt);
        if (key) {
          video.group?.finish();
          video.group = track.appendGroup({ payload, timestamp });
        } else {
          video.group?.writeFrame({ payload, timestamp });
        }
        video.frames++;
        video.bytes += payload.byteLength;
      },
    }),
    frames: 0,
    group: null,
    reportedBytes: 0,
    setup: null,
    track,
  };
  video.encoder.configure(encoderConfig(output));
  return video;
};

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
    try {
      const source = input.data.source === "screen" ? await openScreen() : openPattern();
      cleanups.push(source.stop);
      const output = fitOutput(source.size);
      const support = await VideoEncoder.isConfigSupported(encoderConfig(output));
      if (!support.supported) {
        throw new Error("この大きさでは H.264 のエンコーダーを作れません");
      }

      const origin = new Moq.Origin.Producer();
      cleanups.push(() => {
        origin.close();
      });
      const connection = await Moq.Connection.connect({
        publish: origin.consume(),
        url: new URL(input.data.relayUrl),
        versions: RELAY_VERSIONS,
      });
      cleanups.push(() => {
        connection.close().catch(() => {});
      });
      const route = origin.route(Moq.Path.from(broadcastPath(streamId)));
      cleanups.push(() => {
        route.close();
      });

      const fail = (error: unknown) => {
        console.error("Publishing failed", error);
        stop("failed", `配信が止まりました (${describeError(error)})`);
      };
      const video = openEncoder(output, route.broadcast, fail);
      cleanups.push(() => {
        video.group?.finish();
        video.track.close();
        if (video.encoder.state !== "closed") {
          video.encoder.close();
        }
      });

      let lastGroup = -1;
      const ticker = setInterval(() => {
        const capturedAt = performance.timeOrigin + performance.now();
        source.draw(capturedAt);
        const group = Math.floor(capturedAt / GROUP_MS);
        const keyFrame = group !== lastGroup;
        lastGroup = group;
        if (keyFrame || video.encoder.encodeQueueSize <= MAX_ENCODE_QUEUE) {
          video.ctx.drawImage(source.image, 0, 0, output.width, output.height);
          const frame = new VideoFrame(video.ctx.canvas, {
            timestamp: Math.round(capturedAt * 1000),
          });
          video.encoder.encode(frame, { keyFrame });
          frame.close();
        } else {
          video.dropped++;
        }
      }, 1000 / FRAME_RATE);
      cleanups.push(() => {
        clearInterval(ticker);
      });

      const reporter = setInterval(() => {
        const kbps = ((video.bytes - video.reportedBytes) * 8) / 1000;
        video.reportedBytes = video.bytes;
        update({ stats: { dropped: video.dropped, frames: video.frames, kbps } });
      }, 1000);
      cleanups.push(() => {
        clearInterval(reporter);
      });

      const current: Session = { source, stop: close };
      session = current;
      connection.closed.then(
        (error) => {
          if (session === current) {
            stop(
              "failed",
              `relay との接続が切れました${error ? ` (${describeError(error)})` : ""}`,
            );
          }
        },
        () => {},
      );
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
