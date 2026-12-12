export type FeatureReport = {
  userAgent: string;
  apis: Record<string, boolean>;
  hardwareConcurrency: number;
  deviceMemory?: number;
  devicePixelRatio: number;
  screen: string;
};

const hasRequestVideoFrameCallback = () =>
  "requestVideoFrameCallback" in HTMLVideoElement.prototype;

const detect = (): FeatureReport => {
  const deviceMemory: unknown = Reflect.get(navigator, "deviceMemory");
  return {
    apis: {
      AudioDecoder: "AudioDecoder" in globalThis,
      EncodedVideoChunk: "EncodedVideoChunk" in globalThis,
      ImageDecoder: "ImageDecoder" in globalThis,
      OffscreenCanvas: "OffscreenCanvas" in globalThis,
      VideoDecoder: "VideoDecoder" in globalThis,
      VideoEncoder: "VideoEncoder" in globalThis,
      VideoFrame: "VideoFrame" in globalThis,
      requestVideoFrameCallback: hasRequestVideoFrameCallback(),
    },
    deviceMemory: typeof deviceMemory === "number" ? deviceMemory : undefined,
    devicePixelRatio: window.devicePixelRatio,
    hardwareConcurrency: navigator.hardwareConcurrency,
    screen: `${window.screen.width}x${window.screen.height}`,
    userAgent: navigator.userAgent,
  };
};

const cache: { report?: FeatureReport } = {};

export const detectFeatures = () => {
  cache.report ??= detect();
  return cache.report;
};

export const hasVideoDecoder = () => "VideoDecoder" in globalThis;
