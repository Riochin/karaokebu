import {
  detectAppleKind,
  matchAppleDevices,
  type AppleDeviceMatch,
} from "#/pages/check-screen-size/model/apple-devices.ts";

export type InfoRow = {
  label: string;
  value: string;
};

export type ScreenInfo = {
  screenWidth: number;
  screenHeight: number;
  appleKind: string | null;
  appleMatches: AppleDeviceMatch[];
  clientHintsModel: string | null;
  rows: InfoRow[];
};

const HIGH_ENTROPY_HINTS = [
  "model",
  "platformVersion",
  "architecture",
  "formFactors",
  "fullVersionList",
];

const readUaData = (): object | undefined => {
  const value: unknown = Reflect.get(navigator, "userAgentData");
  return typeof value === "object" && value !== null ? value : undefined;
};

type HighEntropy = {
  text: string;
  model: string | null;
};

const readModel = (values: unknown) => {
  if (typeof values !== "object" || values === null) {
    return null;
  }
  const model: unknown = Reflect.get(values, "model");
  return typeof model === "string" && model !== "" ? model : null;
};

const readHighEntropy = async (uaData: object | undefined): Promise<HighEntropy> => {
  const getHighEntropyValues: unknown = uaData && Reflect.get(uaData, "getHighEntropyValues");
  if (!uaData || typeof getHighEntropyValues !== "function") {
    return { model: null, text: "非対応 (userAgentData なし)" };
  }
  try {
    const values: unknown = await Reflect.apply(getHighEntropyValues, uaData, [HIGH_ENTROPY_HINTS]);
    return { model: readModel(values), text: JSON.stringify(values) };
  } catch (error) {
    return { model: null, text: `取得失敗: ${String(error)}` };
  }
};

const measureCssLength = (length: string) => {
  const probe = document.createElement("div");
  probe.style.position = "absolute";
  probe.style.visibility = "hidden";
  probe.style.width = length;
  document.body.append(probe);
  const { width } = probe.getBoundingClientRect();
  probe.remove();
  return width;
};

const findResolutionDppx = () => {
  for (let tenths = 5; tenths <= 50; tenths++) {
    const dppx = tenths / 10;
    if (matchMedia(`(resolution: ${dppx}dppx)`).matches) {
      return String(dppx);
    }
  }
  return "0.5〜5.0 の 0.1 刻みでは一致なし";
};

const round = (value: number, digits = 2) =>
  String(Math.round(value * 10 ** digits) / 10 ** digits);

export const collectScreenInfo = async (): Promise<ScreenInfo> => {
  const dpr = window.devicePixelRatio;
  const { width: screenWidth, height: screenHeight } = window.screen;
  const uaData = readUaData();
  const appleKind = detectAppleKind(navigator.userAgent, navigator.maxTouchPoints);
  const appleMatches = appleKind
    ? matchAppleDevices({ dpr, kind: appleKind, screenHeight, screenWidth })
    : [];
  const viewport = window.visualViewport;
  const highEntropy = await readHighEntropy(uaData);

  const rows: InfoRow[] = [
    { label: "screen.width × height", value: `${screenWidth} × ${screenHeight}` },
    {
      label: "screen.availWidth × availHeight",
      value: `${window.screen.availWidth} × ${window.screen.availHeight}`,
    },
    {
      label: "window.innerWidth × innerHeight",
      value: `${window.innerWidth} × ${window.innerHeight}`,
    },
    {
      label: "visualViewport (w × h, scale)",
      value: viewport
        ? `${round(viewport.width)} × ${round(viewport.height)}, ${round(viewport.scale, 3)}`
        : "なし",
    },
    { label: "devicePixelRatio", value: String(dpr) },
    {
      label: "物理 px (screen × DPR)",
      value: `${round(screenWidth * dpr)} × ${round(screenHeight * dpr)}`,
    },
    { label: "matchMedia resolution (dppx)", value: findResolutionDppx() },
    {
      label: "screen.orientation.type",
      value: "orientation" in window.screen ? window.screen.orientation.type : "なし",
    },
    { label: "CSS 1mm の実 px", value: round(measureCssLength("100mm") / 100, 4) },
    { label: "CSS 1in の実 px", value: round(measureCssLength("10in") / 10, 4) },
    { label: "navigator.userAgent", value: navigator.userAgent },
    { label: "navigator.platform", value: navigator.platform },
    { label: "navigator.maxTouchPoints", value: String(navigator.maxTouchPoints) },
    { label: "判定 (Apple 端末)", value: appleKind ?? "Apple 端末ではない" },
    {
      label: "userAgentData (low entropy)",
      value: uaData ? JSON.stringify(uaData) : "非対応 (userAgentData なし)",
    },
    { label: "userAgentData (high entropy)", value: highEntropy.text },
  ];

  return {
    appleKind,
    appleMatches,
    clientHintsModel: highEntropy.model,
    rows,
    screenHeight,
    screenWidth,
  };
};
