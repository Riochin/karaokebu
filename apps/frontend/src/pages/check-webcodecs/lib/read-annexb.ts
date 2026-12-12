export type AccessUnit = {
  data: Uint8Array;
  key: boolean;
};

type NalKind = {
  isDelimiter: (header: number) => boolean;
  isKey: (header: number) => boolean;
};

const h264Type = (header: number) => header % 32;
const h265Type = (header: number) => Math.floor(header / 2) % 64;

const h264: NalKind = {
  isDelimiter: (header) => h264Type(header) === 9,
  isKey: (header) => h264Type(header) === 5,
};

const h265: NalKind = {
  isDelimiter: (header) => h265Type(header) === 35,
  isKey: (header) => {
    const type = h265Type(header);
    return type >= 16 && type <= 21;
  },
};

const findStartCodes = (bytes: Uint8Array) => {
  const positions: { start: number; header: number }[] = [];
  for (let i = 0; i + 3 < bytes.length; i++) {
    if (bytes[i] === 0 && bytes[i + 1] === 0 && bytes[i + 2] === 1) {
      const start = i > 0 && bytes[i - 1] === 0 ? i - 1 : i;
      positions.push({ header: bytes[i + 3] ?? 0, start });
      i += 2;
    }
  }
  return positions;
};

export const readAnnexB = (buffer: ArrayBuffer, codec: "h264" | "h265"): AccessUnit[] => {
  const kind = codec === "h264" ? h264 : h265;
  const bytes = new Uint8Array(buffer);
  const units: AccessUnit[] = [];
  let unitStart = -1;
  let key = false;
  for (const { start, header } of findStartCodes(bytes)) {
    if (kind.isDelimiter(header)) {
      if (unitStart >= 0) {
        units.push({ data: bytes.subarray(unitStart, start), key });
      }
      unitStart = start;
      key = false;
    }
    key ||= kind.isKey(header);
  }
  if (unitStart >= 0) {
    units.push({ data: bytes.subarray(unitStart), key });
  }
  return units;
};
