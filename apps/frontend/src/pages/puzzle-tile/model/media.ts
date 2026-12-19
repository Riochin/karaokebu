import { loadImage } from "#/entities/puzzle/index.ts";
import {
  openFrameDecoder,
  openStreamSubscriber,
  type FrameDecoder,
  type StreamSubscriber,
} from "#/shared/lib/moq/index.ts";

export type MediaFrame = {
  source: CanvasImageSource;
  width: number;
  height: number;
  fit: "bounds" | "self";
};

export type PuzzleMedia = {
  frame: (elapsedMs: number) => MediaFrame | null;
  dispose: () => void;
};

type LiveSource = { relayUrl: string; relayCat: string | null; streamId: string; track: string };

export type LiveMediaStatus = {
  status: "loading" | "ready" | "error";
  countdown: number | null;
};

export const openStillMedia = async (url: string): Promise<PuzzleMedia> => {
  const image = await loadImage(url);
  const frame: MediaFrame = {
    fit: "bounds",
    height: image.naturalHeight,
    source: image,
    width: image.naturalWidth,
  };
  return { dispose: () => {}, frame: () => frame };
};

export const openLiveMedia = (
  { relayUrl, relayCat, streamId, track }: LiveSource,
  playoutTime: () => number,
  onStatus: (status: LiveMediaStatus) => void,
): PuzzleMedia => {
  let disposed = false;
  let decoder: FrameDecoder | null = null;
  let subscriber: StreamSubscriber | null = null;
  let retry: ReturnType<typeof setTimeout> | null = null;
  let failures = 0;
  let reported: LiveMediaStatus = { countdown: null, status: "loading" };

  const report = (status: LiveMediaStatus["status"], countdown: number | null = null) => {
    if (status !== reported.status || countdown !== reported.countdown) {
      reported = { countdown, status };
      onStatus(reported);
    }
  };

  const teardown = () => {
    subscriber?.close();
    subscriber = null;
    decoder?.close();
    decoder = null;
  };

  const connect = () => {
    let failed = false;
    const scheduleRetry = (error: unknown) => {
      if (disposed || failed) {
        return;
      }
      failed = true;
      failures++;
      console.warn("The live video was interrupted", error);
      teardown();
      report(failures >= 3 ? "error" : "loading");
      retry = setTimeout(() => {
        retry = null;
        connect();
      }, 2000);
    };
    const current = openFrameDecoder(playoutTime, scheduleRetry);
    decoder = current;
    openStreamSubscriber({
      onClosed: scheduleRetry,
      onFrame: (frame) => {
        current.decode(frame);
      },
      relayCat,
      streamId,
      track,
      url: new URL(relayUrl),
    }).then((opened) => {
      if (disposed || decoder !== current) {
        opened.close();
        return;
      }
      subscriber = opened;
    }, scheduleRetry);
  };

  connect();
  return {
    dispose: () => {
      disposed = true;
      if (retry !== null) {
        clearTimeout(retry);
      }
      teardown();
    },
    frame: () => {
      const latest = decoder?.latest() ?? null;
      if (!latest) {
        const firstFrameAt = decoder?.firstFrameAt() ?? null;
        if (reported.status === "loading" && firstFrameAt !== null) {
          const secondsLeft = Math.ceil((firstFrameAt - playoutTime()) / 1000);
          report("loading", Math.max(1, secondsLeft));
        }
        return null;
      }
      failures = 0;
      report("ready");
      return {
        fit: "self",
        height: latest.displayHeight,
        source: latest,
        width: latest.displayWidth,
      };
    },
  };
};
