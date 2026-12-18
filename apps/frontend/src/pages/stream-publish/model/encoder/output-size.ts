import type { Size } from "#/pages/stream-publish/model/contracts.ts";

const OUTPUT_CAP = { long: 1280, short: 720 };

const even = (n: number) => Math.max(2, Math.floor(n / 2) * 2);

export const fitOutput = ({ width, height }: Size): Size => {
  const landscape = width >= height;
  const scale = Math.min(
    1,
    (landscape ? OUTPUT_CAP.long : OUTPUT_CAP.short) / width,
    (landscape ? OUTPUT_CAP.short : OUTPUT_CAP.long) / height,
  );
  return { height: even(height * scale), width: even(width * scale) };
};
