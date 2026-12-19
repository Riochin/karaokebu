export type DecoderSetup = { codec: string; codedWidth: number; codedHeight: number };

export type StreamFrame = {
  capturedAt: number;
  data: Uint8Array;
  setup: DecoderSetup | null;
};

export const RELAY_VERSIONS = ["moq-transport-18"];

export const relayTokens = (relayCat: string | null) => (relayCat ? [`cat:${relayCat}`] : []);

const KEY_FLAG = 1;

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
