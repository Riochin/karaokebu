import { getDestination } from "@web-kits/audio";
import { STREAM_TIMING } from "tiling-puzzle";

import { STREAM_AUDIO, type AudioChunk } from "#/shared/lib/moq/index.ts";

const SCHEDULE = {
  aheadMs: 300,
  joinSeconds: 0.025,
  maxPending: 300,
  tickMs: 50,
} as const;

export const planChunkStart = (
  desired: number,
  previousEnd: number | null,
  currentTime: number,
): number | null => {
  const start =
    previousEnd !== null && Math.abs(desired - previousEnd) < SCHEDULE.joinSeconds
      ? previousEnd
      : desired;
  return start > currentTime ? start : null;
};

const playAt = (chunk: AudioChunk) => chunk.capturedAt + STREAM_TIMING.playoutDelayMs;

const contextTimeAt = (context: AudioContext, serverTime: number, serverNow: number) => {
  const latency = context.outputLatency || context.baseLatency || 0;
  return context.currentTime - latency + (serverTime - serverNow) / 1000;
};

const DEBUG = { dropped: 0, late: 0, lead: 0, peak: 0, played: 0, received: 0, waiting: 0 };

const showDebug = (context: AudioContext | null) => {
  const id = "audio-debug";
  const panel =
    document.querySelector<HTMLElement>(`#${id}`) ??
    Object.assign(document.createElement("pre"), {
      id,
      style:
        "position:fixed;left:4px;bottom:4px;z-index:99999;margin:0;padding:4px 6px;font:11px/1.3 monospace;color:#fff;background:rgba(0,0,0,.7);pointer-events:none;white-space:pre",
    });
  if (!panel.isConnected) {
    document.body.append(panel);
  }
  panel.textContent = [
    `ctx ${context?.state ?? "none"} ${context?.sampleRate ?? "-"}Hz`,
    `recv ${DEBUG.received} play ${DEBUG.played}`,
    `late ${DEBUG.late} stale ${DEBUG.dropped} wait ${DEBUG.waiting}`,
    `lead ${DEBUG.lead.toFixed(3)}s peak ${DEBUG.peak}`,
  ].join("\n");
};

const preferMediaPlayback = () => {
  if ("audioSession" in navigator && typeof navigator.audioSession === "object") {
    Reflect.set(navigator.audioSession ?? {}, "type", "playback");
  }
};

const sharedContext = () => {
  const { context } = getDestination();
  return context instanceof AudioContext ? context : null;
};

const wakeSound = () => {
  const context = sharedContext();
  if (context && context.state !== "running") {
    context.resume().catch((error: unknown) => {
      console.warn("Could not play the sound of the video", error);
    });
  }
};

export const openAudioPlayout = (now: () => number) => {
  let pending: AudioChunk[] = [];
  let previousEnd: number | null = null;
  const playing = new Set<AudioBufferSourceNode>();
  preferMediaPlayback();
  for (const type of ["pointerdown", "touchend", "click"]) {
    window.addEventListener(type, wakeSound, { capture: true });
  }

  const playChunk = (output: AudioContext, chunk: AudioChunk, start: number) => {
    const buffer = output.createBuffer(1, chunk.samples.length, STREAM_AUDIO.sampleRate);
    buffer.getChannelData(0).set(Float32Array.from(chunk.samples, (s) => s / 32_768));
    const node = output.createBufferSource();
    node.buffer = buffer;
    node.connect(output.destination);
    node.addEventListener("ended", () => {
      playing.delete(node);
    });
    node.start(start);
    playing.add(node);
    return buffer.duration;
  };

  const timer = setInterval(() => {
    const serverNow = now();
    const fresh = pending.filter((chunk) => playAt(chunk) + STREAM_AUDIO.chunkMs > serverNow);
    DEBUG.dropped += pending.length - fresh.length;
    pending = fresh;
    const context = pending.length > 0 ? sharedContext() : null;
    DEBUG.waiting = pending.length;
    showDebug(context);
    if (context?.state !== "running") {
      return;
    }
    const due = pending.filter((chunk) => playAt(chunk) < serverNow + SCHEDULE.aheadMs);
    pending = pending.slice(due.length);
    for (const chunk of due) {
      const desired = contextTimeAt(context, playAt(chunk), serverNow);
      DEBUG.lead = desired - context.currentTime;
      const start = planChunkStart(desired, previousEnd, context.currentTime);
      if (start === null) {
        DEBUG.late += 1;
      } else {
        DEBUG.played += 1;
      }
      previousEnd = start === null ? null : start + playChunk(context, chunk, start);
    }
  }, SCHEDULE.tickMs);

  return {
    close: () => {
      clearInterval(timer);
      for (const type of ["pointerdown", "touchend", "click"]) {
        window.removeEventListener(type, wakeSound, { capture: true });
      }
      for (const node of playing) {
        node.stop();
      }
      playing.clear();
      pending = [];
    },
    push: (chunk: AudioChunk) => {
      DEBUG.received += 1;
      DEBUG.peak = Math.max(0, ...Array.from(chunk.samples, Math.abs));
      pending = [...pending.filter((p) => p.capturedAt !== chunk.capturedAt), chunk]
        .toSorted((a, b) => a.capturedAt - b.capturedAt)
        .slice(-SCHEDULE.maxPending);
    },
  };
};
