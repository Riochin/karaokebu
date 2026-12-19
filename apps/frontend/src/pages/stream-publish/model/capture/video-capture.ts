import { drawPattern } from "#/pages/stream-publish/model/capture/draw-pattern.ts";

import type { CaptureKind, VideoCapture } from "#/pages/stream-publish/model/contracts.ts";

const PATTERN_SIZE = { height: 1080, width: 1920 };

const openPattern = (): VideoCapture => {
  const canvas = new OffscreenCanvas(PATTERN_SIZE.width, PATTERN_SIZE.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not set up the canvas");
  }
  return {
    draw: (capturedAt) => {
      drawPattern(ctx, capturedAt);
    },
    image: canvas,
    size: PATTERN_SIZE,
    stop: () => {},
  };
};

const openScreen = async (frameRate: number): Promise<VideoCapture> => {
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

export const openVideoCapture = async (
  kind: CaptureKind,
  frameRate: number,
): Promise<VideoCapture> => {
  if (kind === "screen") {
    const capture = await openScreen(frameRate);
    return capture;
  }
  return openPattern();
};
