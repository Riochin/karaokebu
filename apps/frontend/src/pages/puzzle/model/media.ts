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

import type { AppType } from "backend";
import type { ImageChoice } from "websocket-contract";

export const SAMPLE_IMAGES = [
  { id: "lake", label: "Lake and boat", thumb: lakeThumb, url: lake },
  { id: "beach", label: "Beach at sunset", thumb: beachThumb, url: beach },
  { id: "stars", label: "Starry peaks", thumb: starsThumb, url: stars },
  { id: "aurora", label: "Aurora", thumb: auroraThumb, url: aurora },
  { id: "forest", label: "Forest path", thumb: forestThumb, url: forest },
  { id: "peaks", label: "Mountain lake", thumb: peaksThumb, url: peaks },
] as const;

export const uploadUrl = (roomId: string, kind: "image" | "video") => {
  const puzzle = hc<AppType>(window.location.origin).api.puzzles[":roomId"];
  return (kind === "image" ? puzzle.image : puzzle.video).$url({ param: { roomId } });
};

export const mediaUrl = (roomId: string, choice: ImageChoice) => {
  if (choice.kind === "sample") {
    return (SAMPLE_IMAGES.find((s) => s.id === choice.id) ?? SAMPLE_IMAGES[0]).url;
  }
  const url = uploadUrl(roomId, choice.kind === "upload" ? "image" : "video");
  url.searchParams.set("v", String(choice.version));
  return url.href;
};

export const loadImage = async (url: string) => {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
};

export const loadVideo = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`failed to fetch the video (${res.status})`);
  }
  const video = document.createElement("video");
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = URL.createObjectURL(await res.blob());
  try {
    await new Promise((resolve, reject) => {
      video.addEventListener("loadeddata", resolve, { once: true });
      video.addEventListener("error", reject, { once: true });
    });
  } catch (error) {
    URL.revokeObjectURL(video.src);
    throw error;
  }
  return video;
};

export const disposeVideo = (video: HTMLVideoElement) => {
  video.pause();
  URL.revokeObjectURL(video.src);
};

export const videoDrift = (currentTime: number, elapsedMs: number, duration: number) => {
  const target = (((elapsedMs / 1000) % duration) + duration) % duration;
  const raw = currentTime - target;
  return { drift: raw - duration * Math.round(raw / duration), target };
};

const SYNC = { gain: 0.5, maxRateOffset: 0.1, seekThreshold: 0.5 } as const;

export const syncVideo = (video: HTMLVideoElement, elapsedMs: number) => {
  if (video.paused) {
    video.play().catch(() => {});
  }
  if (video.seeking || !Number.isFinite(video.duration) || video.duration <= 0) {
    return;
  }
  const { drift, target } = videoDrift(video.currentTime, elapsedMs, video.duration);
  if (Math.abs(drift) > SYNC.seekThreshold) {
    video.currentTime = target;
    video.playbackRate = 1;
    return;
  }
  video.playbackRate =
    1 - Math.min(Math.max(drift * SYNC.gain, -SYNC.maxRateOffset), SYNC.maxRateOffset);
};
