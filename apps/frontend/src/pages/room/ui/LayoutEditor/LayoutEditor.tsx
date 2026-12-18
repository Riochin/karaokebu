import { useId, useState } from "react";

import {
  arrangeInRow,
  boundsOf,
  describePose,
  KEYBOARD_STEP_MM,
  poseForKey,
  rotateQuarter,
  rotationDegrees,
  type Bounds,
} from "#/pages/room/model/geometry.ts";
import styles from "#/pages/room/ui/LayoutEditor/LayoutEditor.module.css";
import { Button, Hint, LiveStatus, Section } from "#/shared/ui/index.ts";

import type { RoomClient } from "#/pages/room/model/room-client.ts";

import type { Pose, RoomDevice } from "room-protocol";

type LayoutEditorProps = {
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

export const LayoutEditor = ({ client, devices, message }: LayoutEditorProps) => {
  const helpId = useId();
  const [drag, setDrag] = useState<Drag | null>(null);
  const shown = devices.map((device) =>
    drag?.id === device.id ? { ...device, pose: drag.current } : device,
  );
  const bounds = drag?.viewBox ?? boundsOf(shown, 40);
  const viewWidth = bounds.maxX - bounds.minX;
  const viewHeight = bounds.maxY - bounds.minY;

  return (
    <Section title="Device layout">
      <Hint id={helpId}>
        Drag the rectangles to match how the devices are placed on the table. The ball passes
        through the green lines. With the keyboard, select a rectangle, move it{" "}
        {KEYBOARD_STEP_MM.normal} mm with the arrow keys ({KEYBOARD_STEP_MM.fine} mm with Shift),
        and rotate it 90° with the R key.
      </Hint>
      <svg
        className={styles.canvas}
        viewBox={`${bounds.minX} ${bounds.minY} ${viewWidth} ${viewHeight}`}
        aria-label="Device layout diagram"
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
              aria-roledescription="movable device"
              aria-label={`${device.label}${isSelf ? " (this device)" : ""}, ${describePose(device.pose)}`}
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
                  client.placeDevice(device, drag.current, "Moved");
                  setDrag(null);
                }
              }}
              onPointerCancel={() => {
                setDrag(null);
              }}
              onKeyDown={(event) => {
                const next = poseForKey(device.pose, event);
                if (next) {
                  event.preventDefault();
                  client.placeDevice(device, next.pose, next.action);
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
            client.setLayout(arrangeInRow(devices), "Arranged all devices in a row");
          }}
        >
          Arrange in a row
        </Button>
      </div>
      <ul className={styles.list} aria-label="Devices">
        {devices.map((device) => (
          <li key={device.id} className={styles.item}>
            <span>
              {device.label}
              {device.id === client.deviceId ? " (this device)" : ""}
              {device.holdsBall ? " · has the ball" : ""}
            </span>
            <span className={styles.itemActions}>
              <Button
                aria-label={`Rotate ${device.label} 90° left`}
                onClick={() => {
                  client.placeDevice(device, rotateQuarter(device.pose, -1), "Rotated");
                }}
              >
                ⟲ 90°
              </Button>
              <Button
                aria-label={`Rotate ${device.label} 90° right`}
                onClick={() => {
                  client.placeDevice(device, rotateQuarter(device.pose, 1), "Rotated");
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
