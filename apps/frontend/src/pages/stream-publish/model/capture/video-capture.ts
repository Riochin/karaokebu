import { drawPattern } from "#/pages/stream-publish/model/capture/draw-pattern.ts";
import { openWhepStream } from "#/pages/stream-publish/model/capture/whep.ts";

import type { CaptureSource, VideoCapture } from "#/pages/stream-publish/model/contracts.ts";

type CaptureOptions = { frameRate: number; onEnded: () => void };

const PATTERN_SIZE = { height: 1080, width: 1920 };
const PICTURE_TIMEOUT_MS = 15_000;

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

const waitForPicture = async (video: HTMLVideoElement) => {
  if (video.videoWidth > 0) {
    return;
  }
  const listening = new AbortController();
  const { signal } = listening;
  try {
    await new Promise<void>((resolve, reject) => {
      const onChange = () => {
        if (video.videoWidth > 0) {
          resolve();
        }
      };
      video.addEventListener("loadedmetadata", onChange, { signal });
      video.addEventListener("resize", onChange, { signal });
      AbortSignal.timeout(PICTURE_TIMEOUT_MS).addEventListener(
        "abort",
        () => {
          reject(new Error("No picture arrived"));
        },
        { signal },
      );
    });
  } finally {
    listening.abort();
  }
};

const fromMediaStream = async (
  stream: MediaStream,
  onEnded: () => void,
  release: () => void,
): Promise<VideoCapture> => {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;
  const stop = () => {
    for (const track of stream.getTracks()) {
      track.removeEventListener("ended", onEnded);
      track.stop();
    }
    video.srcObject = null;
    release();
  };
  try {
    const playing = video.play();
    await waitForPicture(video);
    await playing;
  } catch (error) {
    stop();
    throw error;
  }
  for (const track of stream.getTracks()) {
    track.addEventListener("ended", onEnded);
  }
  return {
    draw: () => {},
    image: video,
    size: { height: video.videoHeight, width: video.videoWidth },
    stop,
  };
};

export const openVideoCapture = async (
  source: CaptureSource,
  { frameRate, onEnded }: CaptureOptions,
): Promise<VideoCapture> => {
  if (source.kind === "screen") {
    const stream = await navigator.mediaDevices.getDisplayMedia({
      audio: false,
      video: { frameRate },
    });
    const capture = await fromMediaStream(stream, onEnded, () => {});
    return capture;
  }
  if (source.kind === "whep") {
    const session = await openWhepStream({ onEnded, token: source.token, url: source.url });
    const capture = await fromMediaStream(session.stream, onEnded, session.close);
    return capture;
  }
  return openPattern();
};
