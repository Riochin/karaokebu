import { drawPattern } from "#/features/publish-stream/model/capture/draw-pattern.ts";

import type { CaptureSource, VideoCapture } from "#/features/publish-stream/model/contracts.ts";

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
    playback: null,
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
    playback: null,
    size: { height: video.videoHeight, width: video.videoWidth },
    stop: () => {
      for (const track of stream.getTracks()) {
        track.stop();
      }
      video.srcObject = null;
    },
  };
};

const openFile = async (file: File): Promise<VideoCapture> => {
  const video = document.createElement("video");
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.src = URL.createObjectURL(file);
  try {
    await video.play();
  } catch (error) {
    URL.revokeObjectURL(video.src);
    throw error;
  }
  return {
    draw: () => {},
    image: video,
    playback: {
      paused: () => video.paused,
      restart: () => {
        video.currentTime = 0;
      },
      toggle: () => {
        if (video.paused) {
          video.play().catch((error: unknown) => {
            console.warn("Failed to resume the video", error);
          });
        } else {
          video.pause();
        }
      },
    },
    size: { height: video.videoHeight, width: video.videoWidth },
    stop: () => {
      video.pause();
      URL.revokeObjectURL(video.src);
    },
  };
};

export const openVideoCapture = async (
  source: CaptureSource,
  frameRate: number,
): Promise<VideoCapture> => {
  const { kind } = source;
  if (source.kind === "file") {
    const capture = await openFile(source.file);
    return capture;
  }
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
