export type DeviceKind = "phone" | "phoneLarge" | "tablet";

export type DeviceSpec = {
  bodyHeight: number;
  bodyWidth: number;
  kind: DeviceKind;
  label: string;
  screenHeight: number;
  screenRadius: number;
  screenWidth: number;
};

export type PlacedDevice = {
  id: string;
  kind: DeviceKind;
  rotated: boolean;
  x: number;
  y: number;
};

export type Rect = {
  height: number;
  width: number;
  x: number;
  y: number;
};

export type TileFrame = {
  bounds: Rect;
  device: PlacedDevice;
  screen: Rect;
  screens: Rect[];
  time: number;
};

export type TilePointerEvent = {
  deviceId: string;
  pointerId: number;
  time: number;
  type: "down" | "move" | "up";
  x: number;
  y: number;
};
