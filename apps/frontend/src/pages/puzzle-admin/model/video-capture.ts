type CaptureSource = { kind: "camera" } | { kind: "file"; file: File };

export type VideoCapture = {
  size: { width: number; height: number };
  image: CanvasImageSource;
  stop: () => void;
  playback: { toggle: () => void; restart: () => void; paused: () => boolean } | null;
};

const openMediaStream = async (stream: MediaStream): Promise<VideoCapture> => {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;
  await video.play();
  return {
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
  if (source.kind === "file") {
    const capture = await openFile(source.file);
    return capture;
  }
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
};
