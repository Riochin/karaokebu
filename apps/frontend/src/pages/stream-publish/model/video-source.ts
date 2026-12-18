import { drawPattern } from "#/pages/stream-publish/lib/draw-pattern.ts";

import type { Size } from "#/pages/stream-publish/model/output-size.ts";

export type VideoSource = {
  image: CanvasImageSource;
  size: Size;
  draw: (now: number) => void;
  stop: () => void;
};

const PATTERN_SIZE = { height: 1080, width: 1920 };

const openPattern = (): VideoSource => {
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

const openScreen = async (frameRate: number): Promise<VideoSource> => {
  const stream = await navigator.mediaDevices.getDisplayMedia({
    audio: false,
    video: { frameRate },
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

export const openVideoSource = async (kind: "pattern" | "screen", frameRate: number) => {
  if (kind === "screen") {
    const source = await openScreen(frameRate);
    return source;
  }
  return openPattern();
};
