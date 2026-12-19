import { describe, expect, it } from "vitest";

import { videoDrift } from "#/pages/puzzle/model/media.ts";

describe("videoDrift", () => {
  it("loops the target time over the video duration", () => {
    expect(videoDrift(0, 12_500, 5)).toEqual({ drift: -2.5, target: 2.5 });
  });

  it("measures drift across the loop point as the short way round", () => {
    expect(videoDrift(4.9, 10_100, 5).drift).toBeCloseTo(-0.2);
    expect(videoDrift(0.1, 9_900, 5).drift).toBeCloseTo(0.2);
  });

  it("reports a video ahead of the server clock as positive drift", () => {
    expect(videoDrift(1.3, 1000, 10).drift).toBeCloseTo(0.3);
  });
});
