import { describe, expect, it } from "vitest";

import {
  decodeAudioChunk,
  decodeStreamFrame,
  encodeAudioChunk,
  encodeStreamFrame,
} from "#/shared/lib/moq/stream-frame.ts";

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

describe("audio chunk", () => {
  const samples = new Int16Array([0, 1, -1, 32_767, -32_768]);

  it("round-trips the samples and the capture time", () => {
    const decoded = decodeAudioChunk(encodeAudioChunk({ capturedAt: 1_765_700_000_020, samples }));
    expect(decoded?.capturedAt).toBe(1_765_700_000_020);
    expect([...(decoded?.samples ?? [])]).toEqual([...samples]);
  });

  it("reads a chunk that sits at an odd offset in a larger buffer", () => {
    const encoded = encodeAudioChunk({ capturedAt: 7, samples });
    const padded = new Uint8Array(encoded.byteLength + 1);
    padded.set(encoded, 1);
    expect([...(decodeAudioChunk(padded.subarray(1))?.samples ?? [])]).toEqual([...samples]);
  });

  it("is told apart from video frames in both directions", () => {
    const audio = encodeAudioChunk({ capturedAt: 1, samples });
    expect(decodeStreamFrame(audio)).toBeUndefined();
    expect(
      decodeAudioChunk(encodeStreamFrame({ capturedAt: 1, data, setup: null })),
    ).toBeUndefined();
  });

  it("rejects an odd byte count or too many samples", () => {
    const audio = encodeAudioChunk({ capturedAt: 1, samples });
    expect(decodeAudioChunk(audio.subarray(0, audio.byteLength - 1))).toBeUndefined();
    const long = encodeAudioChunk({ capturedAt: 1, samples: new Int16Array(4801) });
    expect(decodeAudioChunk(long)).toBeUndefined();
  });
});
