export type ProbeConfig = {
  label: string;
  codec: string;
  width: number;
  height: number;
};

export const probeConfigs: ProbeConfig[] = [
  { codec: "avc1.42C01F", height: 360, label: "H.264 Baseline 3.1", width: 640 },
  { codec: "avc1.4D401F", height: 720, label: "H.264 Main 3.1", width: 1280 },
  { codec: "avc1.640028", height: 1080, label: "H.264 High 4.0", width: 1920 },
  { codec: "hev1.1.6.L90.90", height: 360, label: "H.265 Main 3.0", width: 640 },
  { codec: "hvc1.1.6.L120.90", height: 1080, label: "H.265 Main 4.0", width: 1920 },
  { codec: "vp8", height: 360, label: "VP8", width: 640 },
  { codec: "vp09.00.30.08", height: 360, label: "VP9 Profile 0 3.0", width: 640 },
  { codec: "vp09.00.40.08", height: 1080, label: "VP9 Profile 0 4.0", width: 1920 },
  { codec: "av01.0.04M.08", height: 360, label: "AV1 Main 3.0", width: 640 },
  { codec: "av01.0.08M.08", height: 1080, label: "AV1 Main 4.0", width: 1920 },
];

export const accelerations: HardwareAcceleration[] = [
  "no-preference",
  "prefer-hardware",
  "prefer-software",
];
