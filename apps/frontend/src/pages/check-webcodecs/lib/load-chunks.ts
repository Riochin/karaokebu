import { readAnnexB, type AccessUnit } from "#/pages/check-webcodecs/lib/read-annexb.ts";
import { readIvf } from "#/pages/check-webcodecs/lib/read-ivf.ts";
import { TEST_FPS, type TestStream } from "#/pages/check-webcodecs/model/test-streams.ts";

export const FRAME_DURATION_US = Math.round(1_000_000 / TEST_FPS);

export const toChunks = (units: AccessUnit[]): EncodedVideoChunk[] =>
  units.map(
    (unit, index) =>
      new EncodedVideoChunk({
        data: unit.data,
        duration: FRAME_DURATION_US,
        timestamp: index * FRAME_DURATION_US,
        type: unit.key ? "key" : "delta",
      }),
  );

export const loadUnits = async (stream: TestStream) => {
  const res = await fetch(stream.url);
  if (!res.ok) {
    throw new Error(`fetch failed: ${res.status}`);
  }
  const buffer = await res.arrayBuffer();
  return stream.container === "ivf" ? readIvf(buffer) : readAnnexB(buffer, stream.container);
};
