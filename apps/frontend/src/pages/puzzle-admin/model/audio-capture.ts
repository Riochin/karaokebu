import { STREAM_AUDIO } from "#/shared/lib/moq/index.ts";

export type StereoBlock = { capturedAt: number; left: Float32Array; right: Float32Array };

const CHUNK_FRAMES = (STREAM_AUDIO.sampleRate * STREAM_AUDIO.chunkMs) / 1000;

const RESYNC_MS = 40;

const TAP_PROCESSOR = `
registerProcessor("stereo-tap", class extends AudioWorkletProcessor {
  constructor() {
    super();
    this.left = new Float32Array(${CHUNK_FRAMES});
    this.right = new Float32Array(${CHUNK_FRAMES});
    this.filled = 0;
    this.frame = 0;
  }
  process(inputs) {
    const channels = inputs[0];
    const length = channels[0] ? channels[0].length : 128;
    for (let i = 0; i < length; i++) {
      this.left[this.filled] = channels[0] ? channels[0][i] : 0;
      this.right[this.filled] = channels[1] ? channels[1][i] : this.left[this.filled];
      this.filled++;
      if (this.filled === ${CHUNK_FRAMES}) {
        this.port.postMessage({ frame: this.frame, left: this.left, right: this.right }, [this.left.buffer, this.right.buffer]);
        this.frame += ${CHUNK_FRAMES};
        this.left = new Float32Array(${CHUNK_FRAMES});
        this.right = new Float32Array(${CHUNK_FRAMES});
        this.filled = 0;
      }
    }
    return true;
  }
});
`;

export const mixForPosition = (
  { left, right }: Pick<StereoBlock, "left" | "right">,
  position: number,
): Int16Array => {
  const angle = (Math.min(1, Math.max(0, position)) * Math.PI) / 2;
  const [gainLeft, gainRight] = [Math.cos(angle), Math.sin(angle)];
  return Int16Array.from(left, (l, i) => {
    const mixed = l * gainLeft + (right[i] ?? 0) * gainRight;
    return Math.round(Math.min(1, Math.max(-1, mixed)) * 32_767);
  });
};

export const openAudioCapture = async (
  media: HTMLMediaElement,
  now: () => number,
  onBlock: (block: StereoBlock) => void,
) => {
  const context = new AudioContext({ sampleRate: STREAM_AUDIO.sampleRate });
  try {
    const moduleUrl = URL.createObjectURL(new Blob([TAP_PROCESSOR], { type: "text/javascript" }));
    try {
      await context.audioWorklet.addModule(moduleUrl);
    } finally {
      URL.revokeObjectURL(moduleUrl);
    }
    const tap = new AudioWorkletNode(context, "stereo-tap", {
      channelCount: 2,
      channelCountMode: "explicit",
      channelInterpretation: "speakers",
      numberOfOutputs: 1,
      outputChannelCount: [1],
    });
    context.createMediaElementSource(media).connect(tap);
    tap.connect(context.destination);
    media.muted = false;

    let origin: number | null = null;
    tap.port.addEventListener("message", (event: MessageEvent<{ frame: number } & StereoBlock>) => {
      const { frame, left, right } = event.data;
      const endedAt = now();
      const sinceOrigin = ((frame + CHUNK_FRAMES) / STREAM_AUDIO.sampleRate) * 1000;
      if (origin === null || Math.abs(endedAt - (origin + sinceOrigin)) > RESYNC_MS) {
        origin = endedAt - sinceOrigin;
      }
      onBlock({
        capturedAt: origin + (frame / STREAM_AUDIO.sampleRate) * 1000,
        left,
        right,
      });
    });
    tap.port.start();
  } catch (error) {
    context.close().catch(() => {});
    throw error;
  }
  const resume = () => {
    context.resume().catch((error: unknown) => {
      console.warn("Could not start capturing the sound", error);
    });
  };
  resume();
  return {
    close: () => {
      context.close().catch(() => {});
    },
    resume,
  };
};
