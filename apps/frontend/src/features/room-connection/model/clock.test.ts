import { describe, expect, it } from "vitest";

import { estimateClockOffset } from "#/features/room-connection/model/clock.ts";

describe("estimateClockOffset", () => {
  it("往復の中間時刻とサーバー時刻の差をずれとする", () => {
    expect(estimateClockOffset([{ receivedAt: 1100, sentAt: 1000, serverTime: 6050 }])).toBe(5000);
  });

  it("往復時間が最も短い計測を採用する", () => {
    const offset = estimateClockOffset([
      { receivedAt: 1400, sentAt: 1000, serverTime: 4300 },
      { receivedAt: 2020, sentAt: 2000, serverTime: 5010 },
      { receivedAt: 3200, sentAt: 3000, serverTime: 6000 },
    ]);
    expect(offset).toBe(3000);
  });

  it("計測がなければ null", () => {
    expect(estimateClockOffset([])).toBeNull();
  });
});
