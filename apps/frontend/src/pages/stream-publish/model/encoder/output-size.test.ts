import { describe, expect, it } from "vitest";

import { fitOutput } from "#/pages/stream-publish/model/encoder/output-size.ts";

describe("fitOutput", () => {
  it("keeps small sources at their own size, rounded down to even pixels", () => {
    expect(fitOutput({ height: 541, width: 641 })).toEqual({ height: 540, width: 640 });
  });

  it("caps landscape sources at 1280 × 720", () => {
    expect(fitOutput({ height: 2160, width: 3840 })).toEqual({ height: 720, width: 1280 });
  });

  it("caps portrait sources at 720 × 1280 and keeps the aspect ratio", () => {
    expect(fitOutput({ height: 2400, width: 1080 })).toEqual({ height: 1280, width: 576 });
  });
});
