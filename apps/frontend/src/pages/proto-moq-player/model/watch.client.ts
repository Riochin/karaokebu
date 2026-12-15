import {
  parseRelaySettings,
  readRelaySettings,
  relayUrl,
  saveRelaySettings,
  type RelaySettings,
} from "#/pages/proto-moq-player/model/relay-settings.ts";

import type * as Watch from "@moq/watch";

export type WatchSnapshot = {
  settings: RelaySettings;
  playing: boolean;
  connection: "connecting" | "connected" | "disconnected";
  broadcast: Watch.Status | "idle";
  display: { width: number; height: number } | null;
  framesPerSecond: number;
  error: string | null;
};

type Session = {
  canvas: Watch.Signals.Signal<HTMLCanvasElement | undefined>;
  close: () => void;
};

export const createWatchClient = () => {
  const listeners = new Set<() => void>();
  const idle = {
    broadcast: "idle",
    connection: "disconnected",
    display: null,
    framesPerSecond: 0,
    playing: false,
  } as const;
  let snapshot: WatchSnapshot = { ...idle, error: null, settings: readRelaySettings("watch") };
  let canvas: HTMLCanvasElement | null = null;
  let session: Session | null = null;
  let generation = 0;

  const update = (patch: Partial<WatchSnapshot>) => {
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
    session?.close();
    session = null;
    update({ ...idle, error: null });
  };

  const play = async (settings: RelaySettings) => {
    const current = generation;
    const Moq = await import("@moq/watch");
    if (current !== generation) {
      return;
    }
    const connection = new Moq.Net.Connection({ url: relayUrl(settings) });
    const canvasSignal = new Moq.Signals.Signal<HTMLCanvasElement | undefined>(canvas ?? undefined);
    const player = new Moq.Player({
      audio: { muted: true },
      catalogFormat: "hang",
      enabled: true,
      name: Moq.Net.Path.from(settings.broadcast),
      origin: connection.origin,
      video: { canvas: canvasSignal, visible: "always" },
      viewer: { viewers: connection.viewers },
    });
    let lastFrames = 0;
    const meter = setInterval(() => {
      const frames = player.video.out.stats.peek()?.frames ?? 0;
      update({ framesPerSecond: frames - lastFrames });
      lastFrames = frames;
    }, 1000);
    const disposers = [
      connection.status.watch((connectionStatus) => {
        update({ connection: connectionStatus });
      }),
      connection.error.watch(reportError),
      player.broadcast.out.status.watch((broadcastStatus) => {
        update({ broadcast: broadcastStatus });
      }),
      player.broadcast.out.error.watch(reportError),
      player.video.out.error.watch(reportError),
      player.video.out.display.watch((display) => {
        update({ display: display ?? null });
      }),
    ];
    session = {
      canvas: canvasSignal,
      close: () => {
        clearInterval(meter);
        for (const dispose of disposers) {
          dispose();
        }
        player.close();
        connection.close();
      },
    };
  };

  return {
    attachCanvas: (element: HTMLCanvasElement) => {
      canvas = element;
      session?.canvas.set(element);
      return () => {
        canvas = null;
        session?.canvas.set(undefined);
      };
    },
    enterFullscreen: () => {
      canvas?.requestFullscreen().catch(() => {
        update({ error: "このブラウザでは全画面にできませんでした" });
      });
    },
    getSnapshot: () => snapshot,
    start: (form: FormData) => {
      const parsed = parseRelaySettings(form);
      if (!parsed.success) {
        update({ error: "relay の URL・トークン・broadcast 名の形式を確かめてください" });
        return;
      }
      stop();
      saveRelaySettings("watch", parsed.data);
      update({ error: null, playing: true, settings: parsed.data });
      play(parsed.data).catch((error: unknown) => {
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

export type WatchClient = ReturnType<typeof createWatchClient>;
