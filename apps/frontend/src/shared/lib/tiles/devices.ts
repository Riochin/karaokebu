import type { DeviceKind, DeviceSpec } from "#/shared/lib/tiles/types.ts";

export const deviceSpecs: Record<DeviceKind, DeviceSpec> = {
  phone: {
    bodyHeight: 147.6,
    bodyWidth: 71.6,
    kind: "phone",
    label: "Phone 6.1 inch",
    screenHeight: 140.7,
    screenRadius: 8,
    screenWidth: 64.9,
  },
  phoneLarge: {
    bodyHeight: 160.9,
    bodyWidth: 77.6,
    kind: "phoneLarge",
    label: "Phone 6.7 inch",
    screenHeight: 154.5,
    screenRadius: 9,
    screenWidth: 71.3,
  },
  tablet: {
    bodyHeight: 248.6,
    bodyWidth: 179.5,
    kind: "tablet",
    label: "Tablet 11 inch",
    screenHeight: 227.4,
    screenRadius: 12,
    screenWidth: 158,
  },
};
