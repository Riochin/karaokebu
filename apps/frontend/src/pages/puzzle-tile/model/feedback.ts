import { defineSound, ensureReady } from "@web-kits/audio";

const FEEDBACK = {
  linked: {
    sound: defineSound({
      layers: [
        { envelope: { decay: 0.12 }, gain: 0.3, source: { frequency: 523, type: "sine" } },
        {
          delay: 0.08,
          envelope: { decay: 0.2 },
          gain: 0.3,
          source: { frequency: 784, type: "sine" },
        },
      ],
    }),
    vibration: [20, 50, 30],
  },
  missed: {
    sound: defineSound({
      layers: [0, 0.12].map((delay) => ({
        delay,
        envelope: { decay: 0.1 },
        gain: 0.3,
        source: { frequency: { end: 90, start: 160 }, type: "triangle" as const },
      })),
    }),
    vibration: [40, 60, 40],
  },
  pinch: {
    sound: defineSound({
      envelope: { decay: 0.06 },
      gain: 0.35,
      source: { frequency: { end: 140, start: 320 }, type: "sine" },
    }),
    vibration: [15],
  },
  solved: {
    sound: defineSound({
      layers: [523, 659, 784, 1047].map((frequency, i) => ({
        delay: i * 0.09,
        envelope: { decay: 0.3 },
        gain: 0.25,
        source: { frequency, type: "sine" as const },
      })),
    }),
    vibration: [30, 50, 30, 50, 60],
  },
  touch: {
    sound: defineSound({
      envelope: { decay: 0.04 },
      gain: 0.3,
      source: { frequency: { end: 90, start: 180 }, type: "sine" },
    }),
    vibration: [8],
  },
};

export const unlockFeedback = () => {
  ensureReady().catch((error: unknown) => {
    console.warn("Audio is not available", error);
  });
};

export const playFeedback = (kind: keyof typeof FEEDBACK) => {
  FEEDBACK[kind].sound({ jitter: { detune: 20 } });
  if ("vibrate" in navigator) {
    navigator.vibrate(FEEDBACK[kind].vibration);
  }
};
