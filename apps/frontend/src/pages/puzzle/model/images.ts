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
import type { ImageChoice } from "tiling-puzzle";

export const SAMPLE_IMAGES = [
  { id: "lake", label: "湖とボート", thumb: lakeThumb, url: lake },
  { id: "beach", label: "夕暮れの砂浜", thumb: beachThumb, url: beach },
  { id: "stars", label: "星空と雪山", thumb: starsThumb, url: stars },
  { id: "aurora", label: "オーロラ", thumb: auroraThumb, url: aurora },
  { id: "forest", label: "森の小道", thumb: forestThumb, url: forest },
  { id: "peaks", label: "山と湖", thumb: peaksThumb, url: peaks },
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
