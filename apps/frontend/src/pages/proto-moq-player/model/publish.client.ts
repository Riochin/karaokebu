import { drawTestPattern, TEST_PATTERN_SIZE } from "#/pages/proto-moq-player/lib/test-pattern.ts";
import {
  parseRelaySettings,
  readRelaySettings,
  relayUrl,
  saveRelaySettings,
  type RelaySettings,
} from "#/pages/proto-moq-player/model/relay-settings.ts";

export type PublishSnapshot = {
  settings: RelaySettings;
  publishing: boolean;
  connection: "connecting" | "connected" | "disconnected";
  encoder: { codec: string; width: number; height: number } | null;
  framesPerSecond: number;
  error: string | null;
};

const FRAME_RATE = 30;

export const createPublishClient = () => {
  const listeners = new Set<() => void>();
  const idle = {
    connection: "disconnected",
    encoder: null,
    framesPerSecond: 0,
    publishing: false,
  } as const;
  let snapshot: PublishSnapshot = { ...idle, error: null, settings: readRelaySettings("publish") };
  let pattern: HTMLCanvasElement | null = null;
  let emit: ((canvas: HTMLCanvasElement) => void) | null = null;
  let closeSession: (() => void) | null = null;
  let generation = 0;

  const update = (patch: Partial<PublishSnapshot>) => {
    snapshot = { ...snapshot, ...patch };
    for (const listener of listeners) {
      listener();
    }
  };

  const reportError = (error: Error | undefined) => {
    if (error) {
      update({ error: error.message });
    }
  };

  const stop = () => {
    generation += 1;
    closeSession?.();
    closeSession = null;
    update({ ...idle, error: null });
  };

  const publish = async (settings: RelaySettings) => {
    const current = generation;
    const Moq = await import("@moq/publish");
    if (current !== generation) {
      return;
    }
    const frames = new ReadableStream<VideoFrame>(
      {
        cancel: () => {
          emit = null;
        },
        start: (controller) => {
          emit = (canvas) => {
            if ((controller.desiredSize ?? 0) > 0) {
              controller.enqueue(
                new VideoFrame(canvas, { timestamp: Moq.MediaClock.now().asMicros() }),
              );
            }
          };
        },
      },
      { highWaterMark: 2 },
    );
    const connection = new Moq.Net.Connection({ url: relayUrl(settings) });
    const capture = new Moq.Video.Capture({ source: { frameRate: FRAME_RATE, frames } });
    const broadcast = new Moq.Broadcast({
      display: capture.out.display,
      enabled: true,
      name: Moq.Net.Path.from(settings.broadcast),
      origin: connection.origin,
      rotation: capture.out.rotation,
    });
    const encoder = new Moq.Video.Encoder("video/pattern", { broadcast, capture, enabled: true });
    let lastFrames = 0;
    const meter = setInterval(() => {
      const sent = encoder.out.stats.peek().frames;
      update({ framesPerSecond: sent - lastFrames });
      lastFrames = sent;
    }, 1000);
    const disposers = [
      connection.status.watch((connectionStatus) => {
        update({ connection: connectionStatus });
      }),
      connection.error.watch(reportError),
      encoder.out.error.watch(reportError),
      encoder.out.resolved.watch((config) => {
        update({
          encoder: config
            ? { codec: config.codec, height: config.height, width: config.width }
            : null,
        });
      }),
    ];
    closeSession = () => {
      clearInterval(meter);
      for (const dispose of disposers) {
        dispose();
      }
      emit = null;
      encoder.close();
      broadcast.close();
      capture.close();
      connection.close();
    };
  };

  return {
    attachPattern: (canvas: HTMLCanvasElement) => {
      const ctx = canvas.getContext("2d");
      pattern = canvas;
      canvas.width = TEST_PATTERN_SIZE.width;
      canvas.height = TEST_PATTERN_SIZE.height;
      let frame = 0;
      const timer = setInterval(() => {
        frame += 1;
        if (ctx) {
          drawTestPattern(ctx, new Date(), frame);
          emit?.(canvas);
        }
      }, 1000 / FRAME_RATE);
      return () => {
        clearInterval(timer);
        pattern = null;
      };
    },
    getSnapshot: () => snapshot,
    start: (form: FormData) => {
      const parsed = parseRelaySettings(form);
      if (!parsed.success) {
        update({ error: "relay の URL・トークン・broadcast 名の形式を確かめてください" });
        return;
      }
      if (!pattern) {
        update({ error: "テストパターンの canvas を準備できませんでした" });
        return;
      }
      stop();
      saveRelaySettings("publish", parsed.data);
      update({ error: null, publishing: true, settings: parsed.data });
      publish(parsed.data).catch((error: unknown) => {
        update({ error: error instanceof Error ? error.message : String(error) });
      });
    },
    stop,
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

export type PublishClient = ReturnType<typeof createPublishClient>;
