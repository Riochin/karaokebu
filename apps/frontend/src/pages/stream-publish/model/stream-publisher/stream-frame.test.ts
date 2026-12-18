import { describe, expect, it } from "vitest";

import {
  decodeStreamFrame,
  encodeStreamFrame,
} from "#/pages/stream-publish/model/stream-publisher/stream-frame.ts";

const data = new Uint8Array([0, 0, 0, 1, 0x65, 0x88]);

describe("stream frame", () => {
  it("round-trips a keyframe with its decoder setup", () => {
    const frame = {
      capturedAt: 1_765_700_000_123.5,
      data,
      setup: { codec: "avc1.42e01f", codedHeight: 360, codedWidth: 640 },
    };
    expect(decodeStreamFrame(encodeStreamFrame(frame))).toEqual(frame);
  });

  it("round-trips a delta frame without setup", () => {
    const frame = { capturedAt: 42, data, setup: null };
    expect(decodeStreamFrame(encodeStreamFrame(frame))).toEqual(frame);
  });

  it("reads a frame that sits at an offset in a larger buffer", () => {
    const encoded = encodeStreamFrame({ capturedAt: 7, data, setup: null });
    const padded = new Uint8Array(encoded.byteLength + 3);
    padded.set(encoded, 3);
    expect(decodeStreamFrame(padded.subarray(3))?.capturedAt).toBe(7);
  });

  it("rejects truncated or malformed frames", () => {
    const key = encodeStreamFrame({
      capturedAt: 1,
      data,
      setup: { codec: "avc1.42e01f", codedHeight: 360, codedWidth: 640 },
    });
    expect(decodeStreamFrame(new Uint8Array(4))).toBeUndefined();
    expect(decodeStreamFrame(key.subarray(0, 16))).toBeUndefined();
    expect(decodeStreamFrame(new Uint8Array([2, 0, 0, 0, 0, 0, 0, 0, 0]))).toBeUndefined();
    const badCodec = encodeStreamFrame({
      capturedAt: 1,
      data,
      setup: { codec: "vp09.00", codedHeight: 360, codedWidth: 640 },
    });
    expect(decodeStreamFrame(badCodec)).toBeUndefined();
  });
});
