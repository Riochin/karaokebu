import { loadUnits, toChunks } from "#/pages/check-webcodecs/lib/load-chunks.ts";
import { summarize, type Summary } from "#/pages/check-webcodecs/lib/stats.ts";
import {
  TEST_HEIGHT,
  TEST_WIDTH,
  type TestStream,
} from "#/pages/check-webcodecs/model/test-streams.ts";

export type DecodeBenchResult =
  | {
      ok: true;
      frames: number;
      expected: number;
      throughputFps: number;
      latency: Summary;
      stalled: number;
    }
  | { ok: false; error: string };

type DecoderTrack = {
  error?: string;
  onOutput?: () => void;
};

const OUTPUT_TIMEOUT_MS = 500;

export const errorText = (error: unknown) =>
  error instanceof Error ? `${error.name}: ${error.message}` : String(error);

const createDecoder = (stream: TestStream, ctx: CanvasRenderingContext2D) => {
  const track: DecoderTrack = {};
  const decoder = new VideoDecoder({
    error: (error) => {
      track.error = errorText(error);
    },
    output: (frame) => {
      ctx.drawImage(frame, 0, 0, TEST_WIDTH, TEST_HEIGHT);
      frame.close();
      track.onOutput?.();
    },
  });
  decoder.configure({ codec: stream.codec, optimizeForLatency: true });
  return { decoder, track };
};

const measureThroughput = async (
  stream: TestStream,
  ctx: CanvasRenderingContext2D,
  chunks: EncodedVideoChunk[],
) => {
  let frames = 0;
  const { decoder, track } = createDecoder(stream, ctx);
  track.onOutput = () => {
    frames++;
  };
  const startedAt = performance.now();
  for (const chunk of chunks) {
    decoder.decode(chunk);
  }
  await decoder.flush();
  const elapsed = performance.now() - startedAt;
  decoder.close();
  return { error: track.error, fps: (frames / elapsed) * 1000, frames };
};

const decodeAndWait = async (
  decoder: VideoDecoder,
  track: DecoderTrack,
  chunk: EncodedVideoChunk,
) => {
  const latency = await new Promise<number | false>((resolve) => {
    const startedAt = performance.now();
    const timer = setTimeout(() => {
      resolve(false);
    }, OUTPUT_TIMEOUT_MS);
    track.onOutput = () => {
      clearTimeout(timer);
      resolve(performance.now() - startedAt);
    };
    decoder.decode(chunk);
  });
  return latency;
};

const measureLatency = async (
  stream: TestStream,
  ctx: CanvasRenderingContext2D,
  chunks: EncodedVideoChunk[],
) => {
  const { decoder, track } = createDecoder(stream, ctx);
  const latencies: number[] = [];
  let stalled = 0;
  for (const chunk of chunks) {
    // oxlint-disable-next-line no-await-in-loop -- 1 フレームずつ順に計測するため
    const latency = await decodeAndWait(decoder, track, chunk);
    if (latency === false) {
      stalled++;
    } else {
      latencies.push(latency);
    }
    if (track.error !== undefined) {
      break;
    }
  }
  track.onOutput = undefined;
  await decoder.flush().catch(() => false);
  decoder.close();
  return { error: track.error, latencies, stalled };
};

export const runDecodeBench = async (
  stream: TestStream,
  ctx: CanvasRenderingContext2D,
): Promise<DecodeBenchResult> => {
  try {
    const support = await VideoDecoder.isConfigSupported({ codec: stream.codec });
    if (!support.supported) {
      return { error: "isConfigSupported: false", ok: false };
    }
    const units = await loadUnits(stream);
    const throughput = await measureThroughput(stream, ctx, toChunks(units));
    const latency = await measureLatency(stream, ctx, toChunks(units));
    const error = throughput.error ?? latency.error;
    if (error !== undefined) {
      return { error, ok: false };
    }
    return {
      expected: units.length,
      frames: throughput.frames,
      latency: summarize(latency.latencies),
      ok: true,
      stalled: latency.stalled,
      throughputFps: throughput.fps,
    };
  } catch (error) {
    return { error: errorText(error), ok: false };
  }
};
