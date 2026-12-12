import { isSampleImage, paintSampleImage } from "#/pages/proto-visual-quiz/lib/sample-images.ts";

type LoadedImage = {
  height: number;
  source: CanvasImageSource;
  width: number;
};

type Entry = LoadedImage | "error" | "loading";

const entries = new Map<string, Entry>();

export const loadImage = (src: string, onSettled: () => void) => {
  if (entries.has(src)) {
    return;
  }
  if (isSampleImage(src)) {
    const canvas = paintSampleImage(src);
    entries.set(src, { height: canvas.height, source: canvas, width: canvas.width });
    onSettled();
    return;
  }
  entries.set(src, "loading");
  const image = new Image();
  image.addEventListener("load", () => {
    entries.set(src, { height: image.naturalHeight, source: image, width: image.naturalWidth });
    onSettled();
  });
  image.addEventListener("error", () => {
    entries.set(src, "error");
    onSettled();
  });
  image.src = src;
};

export const peekImage = (src: string) => entries.get(src);
