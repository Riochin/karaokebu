type AppleDeviceKind = "iPhone" | "iPad";

type AppleDevice = {
  kind: AppleDeviceKind;
  cssShort: number;
  cssLong: number;
  dpr: number;
  pixelShort: number;
  pixelLong: number;
  ppi: number;
  models: string;
};

export type AppleDeviceMatch = {
  models: string;
  widthMm: number;
  heightMm: number;
  mmPerCssPx: number;
};

const MM_PER_INCH = 25.4;

const APPLE_DEVICES: AppleDevice[] = [
  {
    cssLong: 568,
    cssShort: 320,
    dpr: 2,
    kind: "iPhone",
    models: "iPhone 5s / SE (第 1 世代)",
    pixelLong: 1136,
    pixelShort: 640,
    ppi: 326,
  },
  {
    cssLong: 667,
    cssShort: 375,
    dpr: 2,
    kind: "iPhone",
    models: "iPhone 6 / 6s / 7 / 8 / SE (第 2・3 世代)",
    pixelLong: 1334,
    pixelShort: 750,
    ppi: 326,
  },
  {
    cssLong: 736,
    cssShort: 414,
    dpr: 3,
    kind: "iPhone",
    models: "iPhone 6 Plus / 6s Plus / 7 Plus / 8 Plus",
    pixelLong: 1920,
    pixelShort: 1080,
    ppi: 401,
  },
  {
    cssLong: 812,
    cssShort: 375,
    dpr: 3,
    kind: "iPhone",
    models: "iPhone X / XS / 11 Pro",
    pixelLong: 2436,
    pixelShort: 1125,
    ppi: 458,
  },
  {
    cssLong: 812,
    cssShort: 375,
    dpr: 3,
    kind: "iPhone",
    models: "iPhone 12 mini / 13 mini",
    pixelLong: 2340,
    pixelShort: 1080,
    ppi: 476,
  },
  {
    cssLong: 896,
    cssShort: 414,
    dpr: 2,
    kind: "iPhone",
    models: "iPhone XR / 11",
    pixelLong: 1792,
    pixelShort: 828,
    ppi: 326,
  },
  {
    cssLong: 896,
    cssShort: 414,
    dpr: 3,
    kind: "iPhone",
    models: "iPhone XS Max / 11 Pro Max",
    pixelLong: 2688,
    pixelShort: 1242,
    ppi: 458,
  },
  {
    cssLong: 844,
    cssShort: 390,
    dpr: 3,
    kind: "iPhone",
    models: "iPhone 12 / 12 Pro / 13 / 13 Pro / 14 / 16e",
    pixelLong: 2532,
    pixelShort: 1170,
    ppi: 460,
  },
  {
    cssLong: 926,
    cssShort: 428,
    dpr: 3,
    kind: "iPhone",
    models: "iPhone 12 Pro Max / 13 Pro Max / 14 Plus",
    pixelLong: 2778,
    pixelShort: 1284,
    ppi: 458,
  },
  {
    cssLong: 852,
    cssShort: 393,
    dpr: 3,
    kind: "iPhone",
    models: "iPhone 14 Pro / 15 / 15 Pro / 16",
    pixelLong: 2556,
    pixelShort: 1179,
    ppi: 460,
  },
  {
    cssLong: 932,
    cssShort: 430,
    dpr: 3,
    kind: "iPhone",
    models: "iPhone 14 Pro Max / 15 Plus / 15 Pro Max / 16 Plus",
    pixelLong: 2796,
    pixelShort: 1290,
    ppi: 460,
  },
  {
    cssLong: 874,
    cssShort: 402,
    dpr: 3,
    kind: "iPhone",
    models: "iPhone 16 Pro / 17 / 17 Pro",
    pixelLong: 2622,
    pixelShort: 1206,
    ppi: 460,
  },
  {
    cssLong: 912,
    cssShort: 420,
    dpr: 3,
    kind: "iPhone",
    models: "iPhone Air",
    pixelLong: 2736,
    pixelShort: 1260,
    ppi: 460,
  },
  {
    cssLong: 956,
    cssShort: 440,
    dpr: 3,
    kind: "iPhone",
    models: "iPhone 16 Pro Max / 17 Pro Max",
    pixelLong: 2868,
    pixelShort: 1320,
    ppi: 460,
  },
  {
    cssLong: 1024,
    cssShort: 768,
    dpr: 2,
    kind: "iPad",
    models: "iPad 9.7 インチ (第 5・6 世代) / iPad Air 2 / iPad Pro 9.7",
    pixelLong: 2048,
    pixelShort: 1536,
    ppi: 264,
  },
  {
    cssLong: 1024,
    cssShort: 768,
    dpr: 2,
    kind: "iPad",
    models: "iPad mini 4 / mini (第 5 世代)",
    pixelLong: 2048,
    pixelShort: 1536,
    ppi: 326,
  },
  {
    cssLong: 1080,
    cssShort: 810,
    dpr: 2,
    kind: "iPad",
    models: "iPad 10.2 インチ (第 7〜9 世代)",
    pixelLong: 2160,
    pixelShort: 1620,
    ppi: 264,
  },
  {
    cssLong: 1112,
    cssShort: 834,
    dpr: 2,
    kind: "iPad",
    models: "iPad Pro 10.5 / iPad Air (第 3 世代)",
    pixelLong: 2224,
    pixelShort: 1668,
    ppi: 264,
  },
  {
    cssLong: 1180,
    cssShort: 820,
    dpr: 2,
    kind: "iPad",
    models: "iPad (第 10 世代以降) / iPad Air (第 4 世代以降の 11 インチ)",
    pixelLong: 2360,
    pixelShort: 1640,
    ppi: 264,
  },
  {
    cssLong: 1194,
    cssShort: 834,
    dpr: 2,
    kind: "iPad",
    models: "iPad Pro 11 (第 1〜4 世代)",
    pixelLong: 2388,
    pixelShort: 1668,
    ppi: 264,
  },
  {
    cssLong: 1210,
    cssShort: 834,
    dpr: 2,
    kind: "iPad",
    models: "iPad Pro 11 (M4 以降)",
    pixelLong: 2420,
    pixelShort: 1668,
    ppi: 264,
  },
  {
    cssLong: 1133,
    cssShort: 744,
    dpr: 2,
    kind: "iPad",
    models: "iPad mini (第 6 世代以降)",
    pixelLong: 2266,
    pixelShort: 1488,
    ppi: 326,
  },
  {
    cssLong: 1366,
    cssShort: 1024,
    dpr: 2,
    kind: "iPad",
    models: "iPad Pro 12.9 / iPad Air 13 (M2・M3)",
    pixelLong: 2732,
    pixelShort: 2048,
    ppi: 264,
  },
  {
    cssLong: 1376,
    cssShort: 1032,
    dpr: 2,
    kind: "iPad",
    models: "iPad Pro 13 (M4 以降)",
    pixelLong: 2752,
    pixelShort: 2064,
    ppi: 264,
  },
];

export const detectAppleKind = (
  userAgent: string,
  maxTouchPoints: number,
): AppleDeviceKind | null => {
  if (userAgent.includes("iPhone")) {
    return "iPhone";
  }
  if (userAgent.includes("iPad") || (userAgent.includes("Macintosh") && maxTouchPoints > 1)) {
    return "iPad";
  }
  return null;
};

const toMm = (pixels: number, ppi: number) => (pixels / ppi) * MM_PER_INCH;

type MatchInput = {
  kind: AppleDeviceKind;
  screenWidth: number;
  screenHeight: number;
  dpr: number;
};

export const matchAppleDevices = ({ kind, screenWidth, screenHeight, dpr }: MatchInput) => {
  const cssShort = Math.min(screenWidth, screenHeight);
  const cssLong = Math.max(screenWidth, screenHeight);
  return APPLE_DEVICES.filter(
    (device) =>
      device.kind === kind &&
      device.cssShort === cssShort &&
      device.cssLong === cssLong &&
      device.dpr === dpr,
  ).map((device): AppleDeviceMatch => ({
    heightMm: toMm(device.pixelLong, device.ppi),
    mmPerCssPx: toMm(device.pixelShort, device.ppi) / device.cssShort,
    models: device.models,
    widthMm: toMm(device.pixelShort, device.ppi),
  }));
};
