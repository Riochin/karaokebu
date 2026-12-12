import av1Url from "#/pages/check-webcodecs/assets/testsrc-av1.ivf?url";
import h264Url from "#/pages/check-webcodecs/assets/testsrc-h264.h264?url";
import h265Url from "#/pages/check-webcodecs/assets/testsrc-h265.h265?url";
import vp8Url from "#/pages/check-webcodecs/assets/testsrc-vp8.ivf?url";
import vp9Url from "#/pages/check-webcodecs/assets/testsrc-vp9.ivf?url";

type StreamContainer = "h264" | "h265" | "ivf";

export type TestStream = {
  id: string;
  label: string;
  codec: string;
  container: StreamContainer;
  url: string;
};

export const TEST_WIDTH = 640;
export const TEST_HEIGHT = 360;
export const TEST_FPS = 60;

export const testStreams: TestStream[] = [
  { codec: "avc1.42C01F", container: "h264", id: "h264", label: "H.264 Baseline", url: h264Url },
  { codec: "hev1.1.6.L90.90", container: "h265", id: "h265", label: "H.265 Main", url: h265Url },
  { codec: "vp8", container: "ivf", id: "vp8", label: "VP8", url: vp8Url },
  { codec: "vp09.00.30.08", container: "ivf", id: "vp9", label: "VP9 Profile 0", url: vp9Url },
  { codec: "av01.0.04M.08", container: "ivf", id: "av1", label: "AV1 Main", url: av1Url },
];
