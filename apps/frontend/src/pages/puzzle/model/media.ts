import { hc } from "hono/client";

import auroraThumb from "#/pages/puzzle/assets/aurora-thumb.webp";
import aurora from "#/pages/puzzle/assets/aurora.webp";
import beachThumb from "#/pages/puzzle/assets/beach-thumb.webp";
import beach from "#/pages/puzzle/assets/beach.webp";
import forestThumb from "#/pages/puzzle/assets/forest-thumb.webp";
import forest from "#/pages/puzzle/assets/forest.webp";
import lakeThumb from "#/pages/puzzle/assets/lake-thumb.webp";
import lake from "#/pages/puzzle/assets/lake.webp";
import peaksThumb from "#/pages/puzzle/assets/peaks-thumb.webp";
import peaks from "#/pages/puzzle/assets/peaks.webp";
import starsThumb from "#/pages/puzzle/assets/stars-thumb.webp";
import stars from "#/pages/puzzle/assets/stars.webp";
import {
  openFrameDecoder,
  openStreamSubscriber,
  type FrameDecoder,
  type StreamSubscriber,
} from "#/shared/lib/moq/index.ts";

import type { AppType } from "backend";
import type { ImageChoice } from "websocket-contract";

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

type LiveSource = { relayUrl: string; streamId: string; track: string };

export const MEDIA_MODES = ["picture", "video", "live"] as const;

export const SAMPLE_IMAGES = [
  { id: "lake", label: "Lake and boat", thumb: lakeThumb, url: lake },
  { id: "beach", label: "Beach at sunset", thumb: beachThumb, url: beach },
  { id: "stars", label: "Starry peaks", thumb: starsThumb, url: stars },
  { id: "aurora", label: "Aurora", thumb: auroraThumb, url: aurora },
  { id: "forest", label: "Forest path", thumb: forestThumb, url: forest },
  { id: "peaks", label: "Mountain lake", thumb: peaksThumb, url: peaks },
] as const;

export const uploadUrl = (roomId: string) =>
  hc<AppType>(window.location.origin).api.puzzles[":roomId"].image.$url({ param: { roomId } });

export const mediaUrl = (roomId: string, choice: ImageChoice) => {
  if (choice.kind === "live") {
    return null;
  }
  if (choice.kind === "sample") {
    return (SAMPLE_IMAGES.find((s) => s.id === choice.id) ?? SAMPLE_IMAGES[0]).url;
  }
  const url = uploadUrl(roomId);
  url.searchParams.set("v", String(choice.version));
  return url.href;
};

export const loadImage = async (url: string) => {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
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

const LIVE_RETRY = { delayMs: 2000, failuresBeforeError: 3 } as const;

export const openLiveMedia = (
  { relayUrl, streamId, track }: LiveSource,
  onStatus: (status: "loading" | "ready" | "error") => void,
): PuzzleMedia => {
  let disposed = false;
  let decoder: FrameDecoder | null = null;
  let subscriber: StreamSubscriber | null = null;
  let retry: ReturnType<typeof setTimeout> | null = null;
  let failures = 0;
  let reported: "loading" | "ready" | "error" = "loading";

  const report = (status: typeof reported) => {
    if (status !== reported) {
      reported = status;
      onStatus(status);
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
      report(failures >= LIVE_RETRY.failuresBeforeError ? "error" : "loading");
      retry = setTimeout(() => {
        retry = null;
        connect();
      }, LIVE_RETRY.delayMs);
    };
    const current = openFrameDecoder(scheduleRetry);
    decoder = current;
    openStreamSubscriber({
      onClosed: scheduleRetry,
      onFrame: (frame) => {
        current.decode(frame);
      },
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
