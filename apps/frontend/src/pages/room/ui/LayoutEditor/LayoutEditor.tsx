import { useId, useState } from "react";

import {
  arrangeInRow,
  boundsOf,
  describePose,
  rotateQuarter,
  rotationDegrees,
  type Bounds,
} from "#/pages/room/model/geometry.ts";
import styles from "#/pages/room/ui/LayoutEditor/LayoutEditor.module.css";
import { Button, Hint, LiveStatus, Section } from "#/shared/ui/index.ts";

import type { RoomClient } from "#/pages/room/model/room-client.ts";

import type { Pose, RoomDevice } from "room-protocol";

type Props = {
  client: RoomClient;
  devices: RoomDevice[];
  message: string;
};

type Drag = {
  id: string;
  startX: number;
  startY: number;
  mmPerPx: number;
  origin: Pose;
  current: Pose;
  viewBox: Bounds;
};

const ARROW_DELTAS: Partial<Record<string, { x: number; y: number }>> = {
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
};

const STEP_MM = { fine: 1, normal: 5 };

export const LayoutEditor = ({ client, devices, message }: Props) => {
  const helpId = useId();
  const [drag, setDrag] = useState<Drag | null>(null);
  const shown = devices.map((device) =>
    drag?.id === device.id ? { ...device, pose: drag.current } : device,
  );
  const bounds = drag?.viewBox ?? boundsOf(shown, 40);
  const viewWidth = bounds.maxX - bounds.minX;
  const viewHeight = bounds.maxY - bounds.minY;

  return (
    <Section title="端末の配置">
      <Hint id={helpId}>
        実際に机に並べた位置に合わせて、四角をドラッグしてください。緑の線の部分をボールが通り抜けます。キーボードでは四角を選んで矢印キーで
        {STEP_MM.normal} mm (Shift を押しながらで {STEP_MM.fine} mm) 動かし、R キーで 90
        度回転できます。
      </Hint>
      <svg
        className={styles.canvas}
        viewBox={`${bounds.minX} ${bounds.minY} ${viewWidth} ${viewHeight}`}
        aria-label="端末の配置図"
        role="group"
      >
        {shown.map((device) => {
          const isSelf = device.id === client.deviceId;
          return (
            <g
              key={device.id}
              className={styles.device}
              transform={`translate(${device.pose.x} ${device.pose.y}) rotate(${rotationDegrees(device.pose)})`}
              tabIndex={0}
              role="button"
              aria-roledescription="移動できる端末"
              aria-label={`${device.label}${isSelf ? " (この端末)" : ""}、${describePose(device.pose)}`}
              aria-describedby={helpId}
              onPointerDown={(event) => {
                const rect = event.currentTarget.ownerSVGElement?.getBoundingClientRect();
                if (!rect) {
                  return;
                }
                event.currentTarget.setPointerCapture(event.pointerId);
                setDrag({
                  current: device.pose,
                  id: device.id,
                  mmPerPx: Math.max(viewWidth / rect.width, viewHeight / rect.height),
                  origin: device.pose,
                  startX: event.clientX,
                  startY: event.clientY,
                  viewBox: bounds,
                });
              }}
              onPointerMove={(event) => {
                if (drag?.id === device.id) {
                  setDrag({
                    ...drag,
                    current: {
                      ...drag.origin,
                      x: drag.origin.x + (event.clientX - drag.startX) * drag.mmPerPx,
                      y: drag.origin.y + (event.clientY - drag.startY) * drag.mmPerPx,
                    },
                  });
                }
              }}
              onPointerUp={() => {
                if (drag?.id === device.id) {
                  client.placeDevice(device, drag.current, "移動しました");
                  setDrag(null);
                }
              }}
              onPointerCancel={() => {
                setDrag(null);
              }}
              onKeyDown={(event) => {
                const delta = ARROW_DELTAS[event.key];
                const step = event.shiftKey ? STEP_MM.fine : STEP_MM.normal;
                if (delta) {
                  event.preventDefault();
                  client.placeDevice(
                    device,
                    {
                      ...device.pose,
                      x: device.pose.x + delta.x * step,
                      y: device.pose.y + delta.y * step,
                    },
                    "移動しました",
                  );
                } else if (event.key.toLowerCase() === "r") {
                  event.preventDefault();
                  client.placeDevice(
                    device,
                    rotateQuarter(device.pose, event.shiftKey ? -1 : 1),
                    "回転しました",
                  );
                }
              }}
            >
              <rect
                className={isSelf ? styles.selfRect : styles.rect}
                x={-device.widthMm / 2}
                y={-device.heightMm / 2}
                width={device.widthMm}
                height={device.heightMm}
                rx={4}
              />
              <line
                className={styles.topMark}
                x1={-device.widthMm / 4}
                x2={device.widthMm / 4}
                y1={-device.heightMm / 2 + 4}
                y2={-device.heightMm / 2 + 4}
              />
              <text className={styles.label} textAnchor="middle" dominantBaseline="middle">
                {device.label}
              </text>
            </g>
          );
        })}
      </svg>
      <div className={styles.actions}>
        <Button
          onClick={() => {
            client.setLayout(arrangeInRow(devices), "すべての端末を横一列に並べました");
          }}
        >
          横一列に並べる
        </Button>
      </div>
      <ul className={styles.list} aria-label="端末の一覧">
        {devices.map((device) => (
          <li key={device.id} className={styles.item}>
            <span>
              {device.label}
              {device.id === client.deviceId ? " (この端末)" : ""}
              {device.holdsBall ? " ・ボールあり" : ""}
            </span>
            <span className={styles.itemActions}>
              <Button
                aria-label={`${device.label} を左に 90 度回転`}
                onClick={() => {
                  client.placeDevice(device, rotateQuarter(device.pose, -1), "回転しました");
                }}
              >
                ⟲ 90°
              </Button>
              <Button
                aria-label={`${device.label} を右に 90 度回転`}
                onClick={() => {
                  client.placeDevice(device, rotateQuarter(device.pose, 1), "回転しました");
                }}
              >
                ⟳ 90°
              </Button>
            </span>
          </li>
        ))}
      </ul>
      <LiveStatus>{message}</LiveStatus>
    </Section>
  );
};
