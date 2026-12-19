import {
  fitImage,
  unionBounds,
  viewRect,
  type Placement,
  type Rect,
  type Rotation,
  type TileSpec,
  type Vec,
} from "#/geometry.ts";

export type Size = { width: number; height: number };

export type CropTile = { track: string; placement: Placement; spec: TileSpec; resolution: Size };

export type TileCrop = { track: string; rotation: Rotation; source: Rect; output: Size };

const ENCODE_CAP = { long: 1920, short: 1080 } as const;

const even = (n: number) => Math.max(2, Math.floor(n / 2) * 2);

export const fitOutput = (size: Size, limit: Size = size): Size => {
  const landscape = size.width >= size.height;
  const scale = Math.min(
    1,
    limit.width / size.width,
    limit.height / size.height,
    (landscape ? ENCODE_CAP.long : ENCODE_CAP.short) / size.width,
    (landscape ? ENCODE_CAP.short : ENCODE_CAP.long) / size.height,
  );
  return { height: even(size.height * scale), width: even(size.width * scale) };
};

export const CENTERED: Vec = { x: 0.5, y: 0.5 };

export const planCrops = (
  source: Size,
  tiles: readonly CropTile[],
  anchor: Vec = CENTERED,
): TileCrop[] => {
  if (tiles.length === 0) {
    return [];
  }
  const views = tiles.map((tile) => viewRect(tile.placement, tile.spec));
  const wall = unionBounds(views);
  const fitted = fitImage(wall, source, "cover");
  const cover = {
    ...fitted,
    x: wall.x + (wall.width - fitted.width) * anchor.x,
    y: wall.y + (wall.height - fitted.height) * anchor.y,
  };
  const pxPerMm = source.width / cover.width;
  return tiles.map(({ placement, resolution, track }, index) => {
    const view = views[index];
    const left = Math.max(0, (view.x - cover.x) * pxPerMm);
    const top = Math.max(0, (view.y - cover.y) * pxPerMm);
    const right = Math.min(source.width, (view.x + view.width - cover.x) * pxPerMm);
    const bottom = Math.min(source.height, (view.y + view.height - cover.y) * pxPerMm);
    const crop = { height: bottom - top, width: right - left, x: left, y: top };
    const screen =
      placement.rotation % 180 === 0
        ? resolution
        : { height: resolution.width, width: resolution.height };
    return {
      output: fitOutput(crop, screen),
      rotation: placement.rotation,
      source: crop,
      track,
    };
  });
};

const slide = ({
  start,
  length,
  total,
  by,
}: Record<"start" | "length" | "total" | "by", number>) => {
  const slack = total - length;
  if (slack < 1) {
    return { anchor: 0.5, offset: 0 };
  }
  const moved = Math.min(Math.max(start + by, 0), slack);
  return { anchor: moved / slack, offset: moved - start };
};

export const dragCrops = (
  source: Size,
  crops: readonly TileCrop[],
  delta: Vec,
): { anchor: Vec; offset: Vec } => {
  const wall = unionBounds(crops.map((crop) => crop.source));
  const x = slide({ by: delta.x, length: wall.width, start: wall.x, total: source.width });
  const y = slide({ by: delta.y, length: wall.height, start: wall.y, total: source.height });
  return { anchor: { x: x.anchor, y: y.anchor }, offset: { x: x.offset, y: y.offset } };
};
