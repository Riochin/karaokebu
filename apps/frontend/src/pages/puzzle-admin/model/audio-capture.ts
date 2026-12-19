import { STREAM_AUDIO } from "#/shared/lib/moq/index.ts";

export type StereoBlock = { capturedAt: number; left: Float32Array; right: Float32Array };

const CAPTURE = {
  chunkFrames: (STREAM_AUDIO.sampleRate * STREAM_AUDIO.chunkMs) / 1000,
  maxSeconds: 600,
  resyncFrames: (STREAM_AUDIO.sampleRate * 40) / 1000,
  tickMs: 10,
} as const;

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
  { file, media }: { file: File; media: HTMLMediaElement },
  now: () => number,
  onBlock: (block: StereoBlock) => void,
) => {
  if (!(media.duration <= CAPTURE.maxSeconds)) {
    throw new Error(`The video is longer than ${CAPTURE.maxSeconds} seconds`);
  }
  const decoder = new OfflineAudioContext(2, 1, STREAM_AUDIO.sampleRate);
  const decoded = await decoder.decodeAudioData(await file.arrayBuffer());
  const left = decoded.getChannelData(0);
  const right = decoded.numberOfChannels > 1 ? decoded.getChannelData(1) : left;
  const take = (channel: Float32Array, start: number) =>
    Float32Array.from(
      { length: CAPTURE.chunkFrames },
      (_, i) => channel[(start + i) % channel.length] ?? 0,
    );

  let next: { capturedAt: number; frame: number } | null = null;
  const timer = setInterval(() => {
    if (media.paused) {
      next = null;
      return;
    }
    const capturedNow = now();
    const frameNow = media.currentTime * STREAM_AUDIO.sampleRate;
    const drift = next
      ? next.frame - (frameNow - ((capturedNow - next.capturedAt) * STREAM_AUDIO.sampleRate) / 1000)
      : Infinity;
    let cursor =
      next && Math.abs(drift) <= CAPTURE.resyncFrames
        ? next
        : { capturedAt: capturedNow, frame: Math.round(frameNow) };
    while (cursor.capturedAt + STREAM_AUDIO.chunkMs <= capturedNow) {
      onBlock({
        capturedAt: cursor.capturedAt,
        left: take(left, cursor.frame),
        right: take(right, cursor.frame),
      });
      cursor = {
        capturedAt: cursor.capturedAt + STREAM_AUDIO.chunkMs,
        frame: cursor.frame + CAPTURE.chunkFrames,
      };
    }
    next = cursor;
  }, CAPTURE.tickMs);

  return {
    close: () => {
      clearInterval(timer);
    },
  };
};
