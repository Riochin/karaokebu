import { describe, expect, it } from "vitest";

import { planChunkStart } from "#/pages/puzzle-tile/model/audio-playout.ts";

describe("planChunkStart", () => {
  it("starts the first chunk at its own time", () => {
    expect(planChunkStart(10.5, null, 10)).toBe(10.5);
  });

  it("joins a chunk to the end of the previous one when they are close, so there is no click", () => {
    expect(planChunkStart(10.51, 10.5, 10)).toBe(10.5);
    expect(planChunkStart(10.49, 10.5, 10)).toBe(10.5);
  });

  it("jumps to the chunk's own time when the clocks have drifted too far apart", () => {
    expect(planChunkStart(10.6, 10.5, 10)).toBe(10.6);
  });

  it("skips a chunk that is already too late to play", () => {
    expect(planChunkStart(9.9, null, 10)).toBeNull();
    expect(planChunkStart(10.01, 9.99, 10)).toBeNull();
  });
});
