import { FRAME_DURATION_US, loadUnits } from "#/pages/check-webcodecs/lib/load-chunks.ts";
import { errorText } from "#/pages/check-webcodecs/lib/run-decode-bench.ts";
import { summarize, type Summary } from "#/pages/check-webcodecs/lib/stats.ts";
import {
  TEST_HEIGHT,
  TEST_WIDTH,
  type TestStream,
} from "#/pages/check-webcodecs/model/test-streams.ts";

import type { AccessUnit } from "#/pages/check-webcodecs/lib/read-annexb.ts";

export type PlaybackResult =
  | {
      ok: true;
      total: number;
      drawn: number;
      dropped: number;
      lateFrames: number;
      underflows: number;
      lateness: Summary;
      rafInterval: Summary;
      hiddenCount: number;
    }
  | { ok: false; error: string };

type PlaybackState = {
  queue: VideoFrame[];
  lateness: number[];
  rafIntervals: number[];
  fed: number;
  drawn: number;
  dropped: number;
  lateFrames: number;
  underflows: number;
  hiddenCount: number;
  error?: string;
  startAt?: number;
  lastTick?: number;
};

const LOOPS = 3;
const MAX_QUEUED_FRAMES = 6;
const MAX_DECODE_QUEUE = 3;
const PREROLL_MS = 100;

type Session = {
  decoder: VideoDecoder;
  units: AccessUnit[];
  total: number;
  ctx: CanvasRenderingContext2D;
  state: PlaybackState;
};

const feed = ({ decoder, units, total, state }: Session) => {
  while (
    state.fed < total &&
    decoder.state === "configured" &&
    decoder.decodeQueueSize < MAX_DECODE_QUEUE &&
    state.queue.length < MAX_QUEUED_FRAMES
  ) {
    const unit = units.at(state.fed % units.length);
    if (unit === undefined) {
      return;
    }
    decoder.decode(
      new EncodedVideoChunk({
        data: unit.data,
        duration: FRAME_DURATION_US,
        timestamp: state.fed * FRAME_DURATION_US,
        type: unit.key ? "key" : "delta",
      }),
    );
    state.fed++;
  }
};

const drawDue = ({ ctx, state }: Session, now: number) => {
  if (state.startAt === undefined || now < state.startAt) {
    return;
  }
  const elapsedUs = (now - state.startAt) * 1000;
  while ((state.queue.at(1)?.timestamp ?? Infinity) <= elapsedUs) {
    state.queue.shift()?.close();
    state.dropped++;
  }
  const head = state.queue.at(0);
  if (head === undefined) {
    if ((state.drawn + state.dropped) * FRAME_DURATION_US <= elapsedUs) {
      state.underflows++;
    }
    return;
  }
  if (head.timestamp <= elapsedUs) {
    ctx.drawImage(head, 0, 0, TEST_WIDTH, TEST_HEIGHT);
    state.lateness.push((elapsedUs - head.timestamp) / 1000);
    if (elapsedUs - head.timestamp > FRAME_DURATION_US) {
      state.lateFrames++;
    }
    head.close();
    state.queue.shift();
    state.drawn++;
  }
};

const playUntilDone = async (session: Session) => {
  const { state, total } = session;
  await new Promise<void>((resolve) => {
    const loop = (now: number) => {
      if (state.lastTick !== undefined) {
        state.rafIntervals.push(now - state.lastTick);
      }
      state.lastTick = now;
      feed(session);
      drawDue(session, now);
      if (state.drawn + state.dropped >= total || state.error !== undefined) {
        resolve();
        return;
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
};

export const runPlayback = async (
  stream: TestStream,
  ctx: CanvasRenderingContext2D,
): Promise<PlaybackResult> => {
  try {
    const units = await loadUnits(stream);
    const total = units.length * LOOPS;
    const state: PlaybackState = {
      drawn: 0,
      dropped: 0,
      fed: 0,
      hiddenCount: 0,
      lateFrames: 0,
      lateness: [],
      queue: [],
      rafIntervals: [],
      underflows: 0,
    };
    const decoder = new VideoDecoder({
      error: (error) => {
        state.error = errorText(error);
      },
      output: (frame) => {
        state.queue.push(frame);
        state.startAt ??= performance.now() + PREROLL_MS;
      },
    });
    decoder.configure({ codec: stream.codec, optimizeForLatency: true });
    const session: Session = { ctx, decoder, state, total, units };
    decoder.addEventListener("dequeue", () => {
      feed(session);
    });
    const onVisibility = () => {
      if (document.hidden) {
        state.hiddenCount++;
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    await playUntilDone(session);

    document.removeEventListener("visibilitychange", onVisibility);
    for (const frame of state.queue) {
      frame.close();
    }
    if (decoder.state !== "closed") {
      decoder.close();
    }
    if (state.error !== undefined) {
      return { error: state.error, ok: false };
    }
    return {
      drawn: state.drawn,
      dropped: state.dropped,
      hiddenCount: state.hiddenCount,
      lateFrames: state.lateFrames,
      lateness: summarize(state.lateness),
      ok: true,
      rafInterval: summarize(state.rafIntervals),
      total,
      underflows: state.underflows,
    };
  } catch (error) {
    return { error: errorText(error), ok: false };
  }
};
