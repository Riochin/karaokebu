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
      <h1 className={styles.title}>スマホモック</h1>
      <p className={styles.lead}>
        机に並べたスマホを実寸 (mm)
        で再現する。全体の座標で描いた絵を、各端末が自分の画面の範囲だけ映す。
      </p>

      <div className={styles.controls}>
        <label className={styles.field}>
          並べ方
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
          {arranging ? "並べ替えを終える" : "並べ替える"}
        </button>
        <button
          type="button"
          onClick={() => {
            addDevice("phone");
          }}
        >
          スマホを足す
        </button>
        <button
          type="button"
          onClick={() => {
            addDevice("tablet");
          }}
        >
          タブレットを足す
        </button>
        <button
          type="button"
          disabled={devices.length === 0}
          onClick={() => {
            setDevices(devices.slice(0, -1));
          }}
        >
          1 台減らす
        </button>
        <button
          type="button"
          onClick={() => {
            strokesRef.current = [];
          }}
        >
          線を消す
        </button>
      </div>

      <p className={styles.hint}>
        {arranging
          ? "端末をドラッグで動かす。ダブルクリックで縦横を切り替える"
          : "画面をなぞると線が引ける。端末の境目では指が離れたことになる"}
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

      <Link to="/dev/proto">プロトタイプ一覧へ</Link>
    </main>
  );
};
