import { describe, expect, it } from "vitest";

import { flickVelocity } from "#/widgets/ball-table/model/flick.ts";

describe("flickVelocity", () => {
  it("直近の移動から mm/s の速度を求める", () => {
    const v = flickVelocity(
      [
        { t: 0, x: 0, y: 0 },
        { t: 50, x: 50, y: -25 },
      ],
      0.2,
    );
    expect(v?.x).toBeCloseTo(200);
    expect(v?.y).toBeCloseTo(-100);
  });

  it("古い移動は無視して、指を離す直前の速さを使う", () => {
    const v = flickVelocity(
      [
        { t: 0, x: 0, y: 0 },
        { t: 500, x: 0, y: 0 },
        { t: 550, x: 100, y: 0 },
      ],
      1,
    );
    expect(v?.x).toBeCloseTo(2000);
  });

  it("ゆっくり動かしたりタップしたりしただけでは、はじいたことにしない", () => {
    expect(flickVelocity([{ t: 0, x: 0, y: 0 }], 1)).toBeNull();
    expect(
      flickVelocity(
        [
          { t: 0, x: 0, y: 0 },
          { t: 100, x: 1, y: 0 },
        ],
        0.2,
      ),
    ).toBeNull();
  });
});
