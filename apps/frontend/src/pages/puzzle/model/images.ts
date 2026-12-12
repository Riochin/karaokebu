import { hc } from "hono/client";

import city from "#/pages/puzzle/assets/city.svg";
import shapes from "#/pages/puzzle/assets/shapes.svg";
import sunset from "#/pages/puzzle/assets/sunset.svg";

import type { AppType } from "backend";
import type { ImageChoice } from "tiling-puzzle";

export const SAMPLE_IMAGES = [
  { id: "sunset", label: "夕焼けの湖", url: sunset },
  { id: "city", label: "夜の街", url: city },
  { id: "shapes", label: "図形と文字", url: shapes },
] as const;

export const imageUrl = (roomId: string, choice: ImageChoice) => {
  if (choice.kind === "sample") {
    return (SAMPLE_IMAGES.find((s) => s.id === choice.id) ?? SAMPLE_IMAGES[0]).url;
  }
  const url = hc<AppType>(window.location.origin).api.puzzles[":roomId"].image.$url({
    param: { roomId },
  });
  url.searchParams.set("v", String(choice.version));
  return url.href;
};

export const loadImage = async (url: string) => {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
};
