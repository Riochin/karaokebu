export type DecoderSetup = { codec: string; codedWidth: number; codedHeight: number };

export type StreamFrame = {
  capturedAt: number;
  data: Uint8Array;
  setup: DecoderSetup | null;
};

export type AudioChunk = { capturedAt: number; samples: Int16Array };

export const STREAM_AUDIO = { chunkMs: 20, maxSamples: 4800, sampleRate: 24_000 } as const;

export const RELAY_VERSIONS = ["moq-transport-18"];

export const relayTokens = (relayCat: string | null) => (relayCat ? [`cat:${relayCat}`] : []);

const KEY_FLAG = 1;
const AUDIO_FLAG = 2;
const HEADER_BYTES = 9;

export const encodeStreamFrame = ({ capturedAt, data, setup }: StreamFrame): Uint8Array => {
  const codec = new TextEncoder().encode(setup?.codec ?? "");
  const headerLength = setup ? 9 + 5 + codec.byteLength : 9;
  const bytes = new Uint8Array(headerLength + data.byteLength);
  const view = new DataView(bytes.buffer);
  view.setUint8(0, setup ? KEY_FLAG : 0);
  view.setFloat64(1, capturedAt);
  if (setup) {
    view.setUint16(9, setup.codedWidth);
    view.setUint16(11, setup.codedHeight);
    view.setUint8(13, codec.byteLength);
    bytes.set(codec, 14);
  }
  bytes.set(data, headerLength);
  return bytes;
};

export const decodeStreamFrame = (bytes: Uint8Array): StreamFrame | undefined => {
  if (bytes.byteLength < 9) {
    return undefined;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const flags = view.getUint8(0);
  const capturedAt = view.getFloat64(1);
  if (!Number.isFinite(capturedAt) || flags > KEY_FLAG) {
    return undefined;
  }
  if (flags !== KEY_FLAG) {
    return { capturedAt, data: bytes.subarray(9), setup: null };
  }
  if (bytes.byteLength < 14) {
    return undefined;
  }
  const codedWidth = view.getUint16(9);
  const codedHeight = view.getUint16(11);
  const codecEnd = 14 + view.getUint8(13);
  const codec = new TextDecoder().decode(bytes.subarray(14, codecEnd));
  const validSize = [codedWidth, codedHeight].every((n) => n > 0 && n <= 4096);
  if (bytes.byteLength < codecEnd || !validSize || !/^avc1\.[0-9a-f]{6}$/i.test(codec)) {
    return undefined;
  }
  return { capturedAt, data: bytes.subarray(codecEnd), setup: { codec, codedHeight, codedWidth } };
};

export const encodeAudioChunk = ({ capturedAt, samples }: AudioChunk): Uint8Array => {
  const bytes = new Uint8Array(HEADER_BYTES + samples.byteLength);
  const view = new DataView(bytes.buffer);
  view.setUint8(0, AUDIO_FLAG);
  view.setFloat64(1, capturedAt);
  bytes.set(new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength), HEADER_BYTES);
  return bytes;
};

export const decodeAudioChunk = (bytes: Uint8Array): AudioChunk | undefined => {
  if (bytes.byteLength < HEADER_BYTES || bytes[0] !== AUDIO_FLAG) {
    return undefined;
  }
  const capturedAt = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getFloat64(1);
  const length = bytes.byteLength - HEADER_BYTES;
  if (!Number.isFinite(capturedAt) || length % 2 !== 0 || length / 2 > STREAM_AUDIO.maxSamples) {
    return undefined;
  }
  return { capturedAt, samples: new Int16Array(bytes.slice(HEADER_BYTES).buffer) };
};
