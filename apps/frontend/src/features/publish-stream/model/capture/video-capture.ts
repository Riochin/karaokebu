import { drawPattern } from "#/features/publish-stream/model/capture/draw-pattern.ts";

import type { CaptureKind, VideoCapture } from "#/features/publish-stream/model/contracts.ts";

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

const openMediaStream = async (stream: MediaStream): Promise<VideoCapture> => {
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
    const stream = await navigator.mediaDevices.getDisplayMedia({
      audio: false,
      video: { frameRate },
    });
    const capture = await openMediaStream(stream);
    return capture;
  }
  if (kind === "camera") {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: "environment",
        frameRate,
        height: { ideal: 1080 },
        width: { ideal: 1920 },
      },
    });
    const capture = await openMediaStream(stream);
    return capture;
  }
  return openPattern();
};
