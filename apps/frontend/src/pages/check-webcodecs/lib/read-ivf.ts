import type { AccessUnit } from "#/pages/check-webcodecs/lib/read-annexb.ts";

const FILE_HEADER_SIZE = 32;
const FRAME_HEADER_SIZE = 12;

export const readIvf = (buffer: ArrayBuffer): AccessUnit[] => {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const units: AccessUnit[] = [];
  let offset = view.getUint16(6, true) || FILE_HEADER_SIZE;
  while (offset + FRAME_HEADER_SIZE <= bytes.length) {
    const size = view.getUint32(offset, true);
    const dataStart = offset + FRAME_HEADER_SIZE;
    units.push({ data: bytes.subarray(dataStart, dataStart + size), key: units.length === 0 });
    offset = dataStart + size;
  }
  return units;
};
