import { useRef, useState } from "react";

import { Link } from "react-router";

import { drawDemo, type Stroke } from "#/pages/proto-mock/lib/draw-demo.ts";
import styles from "#/pages/proto-mock/ui/ProtoMockPage/ProtoMockPage.module.css";
import {
  bodyRect,
  layoutPresets,
  unionBounds,
  type DeviceKind,
  type PlacedDevice,
  type TilePointerEvent,
} from "#/shared/lib/tiles/index.ts";
import { TileWall } from "#/shared/ui/TileWall/index.ts";

const maxStrokes = 50;

const nextDeviceId = (devices: PlacedDevice[], kind: DeviceKind) => {
  const prefix = kind === "tablet" ? "t" : "p";
  const used = new Set(devices.map((device) => device.id));
  let index = 1;
  while (used.has(`${prefix}${index}`)) {
    index += 1;
  }
  return `${prefix}${index}`;
};

export const ProtoMockPage = () => {
  const [presetId, setPresetId] = useState(layoutPresets[0]?.id ?? "");
  const [devices, setDevices] = useState<PlacedDevice[]>(() => layoutPresets[0]?.devices ?? []);
  const [arranging, setArranging] = useState(false);
  const strokesRef = useRef<Stroke[]>([]);
  const activeStrokesRef = useRef(new Map<string, Stroke>());

  const choosePreset = (id: string) => {
    setPresetId(id);
    setDevices(layoutPresets.find((preset) => preset.id === id)?.devices ?? []);
  };

  const addDevice = (kind: DeviceKind) => {
    const bounds = unionBounds(devices.map((device) => bodyRect(device)));
    setDevices([
      ...devices,
      {
        id: nextDeviceId(devices, kind),
        kind,
        rotated: false,
        x: bounds.x + bounds.width + 1,
        y: bounds.y,
      },
    ]);
  };

  const handlePointer = (event: TilePointerEvent) => {
    const key = `${event.deviceId}:${event.pointerId}`;
    const point = { x: event.x, y: event.y };
    if (event.type === "down") {
      const stroke = { id: `${key}:${event.time}`, points: [point] };
      activeStrokesRef.current.set(key, stroke);
      strokesRef.current = [...strokesRef.current.slice(1 - maxStrokes), stroke];
      return;
    }
    activeStrokesRef.current.get(key)?.points.push(point);
    if (event.type === "up") {
      activeStrokesRef.current.delete(key);
    }
  };

  return (
    <main className={styles.root}>
      <h1 className={styles.title}>Phone mock</h1>
      <p className={styles.lead}>
        Simulates phones laid on a table at real size (mm). Each device shows only its own part of a
        picture drawn in shared coordinates.
      </p>

      <div className={styles.controls}>
        <label className={styles.field}>
          Layout
          <select
            value={presetId}
            onChange={(event) => {
              choosePreset(event.target.value);
            }}
          >
            {layoutPresets.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          aria-pressed={arranging}
          onClick={() => {
            setArranging(!arranging);
          }}
        >
          {arranging ? "Finish rearranging" : "Rearrange"}
        </button>
        <button
          type="button"
          onClick={() => {
            addDevice("phone");
          }}
        >
          Add a phone
        </button>
        <button
          type="button"
          onClick={() => {
            addDevice("tablet");
          }}
        >
          Add a tablet
        </button>
        <button
          type="button"
          disabled={devices.length === 0}
          onClick={() => {
            setDevices(devices.slice(0, -1));
          }}
        >
          Remove one
        </button>
        <button
          type="button"
          onClick={() => {
            strokesRef.current = [];
          }}
        >
          Clear lines
        </button>
      </div>

      <p className={styles.hint}>
        {arranging
          ? "Drag a device to move it. Double-click to switch between portrait and landscape"
          : "Draw on the screens to make lines. Crossing between devices counts as lifting your finger"}
      </p>

      <TileWall
        arranging={arranging}
        devices={devices}
        draw={(ctx, frame) => {
          drawDemo(ctx, frame, strokesRef.current);
        }}
        onDevicesChange={setDevices}
        onPointer={handlePointer}
      />

      <Link to="/dev/proto">Back to prototypes</Link>
    </main>
  );
};
