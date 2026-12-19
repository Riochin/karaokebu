import { describe, expect, it } from "vitest";

import { mixForPosition } from "#/pages/puzzle-admin/model/audio-capture.ts";

const block = { left: new Float32Array([0.5, -0.5]), right: new Float32Array([0.25, 0.25]) };

describe("mixForPosition", () => {
  it("plays only the left channel at the left edge and only the right at the right edge", () => {
    expect([...mixForPosition(block, 0)]).toEqual([16_384, -16_383]);
    expect([...mixForPosition(block, 1)]).toEqual([8192, 8192]);
  });

  it("blends both channels at equal power in the middle", () => {
    const half = Math.SQRT1_2;
    expect([...mixForPosition(block, 0.5)]).toEqual([
      Math.round((0.5 + 0.25) * half * 32_767),
      Math.round((-0.5 + 0.25) * half * 32_767),
    ]);
  });

  it("clamps positions outside the video and samples that would clip", () => {
    const loud = { left: new Float32Array([1]), right: new Float32Array([1]) };
    expect([...mixForPosition(loud, 0.5)]).toEqual([32_767]);
    expect([...mixForPosition(block, -3)]).toEqual([...mixForPosition(block, 0)]);
  });
});
