import { describe, expect, it } from "vitest";

import {
  detectDevice,
  modelNamesOf,
  sizeFromMmPerPx,
  type ScreenInfo,
} from "#/pages/puzzle/model/device-catalog.ts";

const iPhoneUa = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X)";
const androidUa = "Mozilla/5.0 (Linux; Android 10; K)";

const info = (patch: Partial<ScreenInfo>): ScreenInfo => ({
  dpr: 3,
  maxTouchPoints: 5,
  model: "",
  screenHeight: 852,
  screenWidth: 393,
  userAgent: iPhoneUa,
  ...patch,
});

describe("detectDevice", () => {
  it("looks up an iPhone from its screen size and pixel ratio", () => {
    const { size } = detectDevice(info({}));
    expect(size.sizeSource).toBe("catalog");
    expect(size.bodyWidthMm).toBe(71.6);
    expect(size.mmPerPx * 393).toBeCloseTo(65.1, 1);
  });

  it("treats a landscape screen the same as portrait", () => {
    expect(detectDevice(info({ screenHeight: 393, screenWidth: 852 })).size.sizeSource).toBe(
      "catalog",
    );
  });

  it("falls back to an estimate when two models share the same screen", () => {
    const detection = detectDevice(info({ screenHeight: 812, screenWidth: 375 }));
    expect(detection.size.sizeSource).toBe("estimate");
    expect(detection.candidates).toHaveLength(2);
  });

  it("looks up an Android phone from its Client Hints model", () => {
    const detection = detectDevice(
      info({
        dpr: 2.625,
        model: "Pixel 8",
        screenHeight: 914,
        screenWidth: 411,
        userAgent: androidUa,
      }),
    );
    expect(detection.size).toMatchObject({
      bodyWidthMm: 70.8,
      label: "Pixel 8",
      sizeSource: "catalog",
    });
  });
});

describe("sizeFromMmPerPx", () => {
  it("picks the catalog body whose screen matches the card measurement", () => {
    const size = sizeFromMmPerPx(info({ screenHeight: 812, screenWidth: 375 }), {
      label: "iPhone",
      mmPerPx: 57.6 / 375,
      sizeSource: "card",
    });
    expect(size).toMatchObject({ bodyWidthMm: 64.2, label: "iPhone 12 mini / 13 mini" });
  });

  it("adds an estimated bezel when nothing in the catalog matches", () => {
    const size = sizeFromMmPerPx(
      info({ screenHeight: 800, screenWidth: 360, userAgent: androidUa }),
      {
        label: "Android",
        mmPerPx: 0.18,
        sizeSource: "card",
      },
    );
    expect(size.bodyWidthMm).toBeCloseTo(360 * 0.18 + 7);
  });
});

describe("modelNamesOf", () => {
  it("splits a group of models that share one screen into single model names", () => {
    expect(modelNamesOf("iPhone 12 / 13 / 14 / 16e")).toEqual([
      "iPhone 12",
      "iPhone 13",
      "iPhone 14",
      "iPhone 16e",
    ]);
    expect(modelNamesOf("iPad Pro 12.9 / iPad Air 13")).toEqual(["iPad Pro 12.9", "iPad Air 13"]);
    expect(modelNamesOf("iPhone Air")).toEqual(["iPhone Air"]);
  });

  it("names an Android device by the model it reports", () => {
    const detection = detectDevice(
      info({
        dpr: 2.625,
        model: "Pixel 10",
        screenHeight: 923,
        screenWidth: 411,
        userAgent: androidUa,
      }),
    );
    expect(detection.size.label).toBe("Pixel 10");
  });
});
