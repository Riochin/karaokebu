import { useId, useRef, useState } from "react";

import {
  arrangeInRow,
  boundsOf,
  rotateQuarter,
  rotationDegrees,
  type Bounds,
  type PoseUpdate,
} from "#/features/layout-editor/model/layout.ts";
import styles from "#/features/layout-editor/ui/LayoutEditor/LayoutEditor.module.css";

import type { Vec } from "#/shared/lib/vector/index.ts";

import type { Pose, RoomDevice } from "room-protocol";

type Props = {
  devices: RoomDevice[];
  selfId: string | null;
  onCommit: (poses: PoseUpdate[]) => void;
};

type Drag = {
  id: string;
  start: Vec;
  origin: Pose;
  current: Pose;
  viewBox: Bounds;
};

type Optimistic = { base: RoomDevice[]; poses: Partial<Record<string, Pose>> };

const VIEW_PADDING_MM = 40;
const MOVE_STEP_MM = 5;
const FINE_STEP_MM = 1;

const describePose = (pose: Pose) =>
  `x ${Math.round(pose.x)} mm、y ${Math.round(pose.y)} mm、回転 ${rotationDegrees(pose)} 度`;

const ARROW_DELTAS: Partial<Record<string, Vec>> = {
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
};

export const LayoutEditor = ({ devices, selfId, onCommit }: Props) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const helpId = useId();
  const headingId = useId();
  const [drag, setDrag] = useState<Drag | null>(null);
  const [optimistic, setOptimistic] = useState<Optimistic>({ base: devices, poses: {} });
  const [announcement, setAnnouncement] = useState("");
  const pending = optimistic.base === devices ? optimistic.poses : {};

  const shown = devices.map((device) => {
    const pose = drag?.id === device.id ? drag.current : pending[device.id];
    return pose ? { ...device, pose } : device;
  });
  const bounds = drag?.viewBox ?? boundsOf(shown, VIEW_PADDING_MM);

  const toSvgPoint = (clientX: number, clientY: number): Vec | null => {
    const ctm = svgRef.current?.getScreenCTM();
    if (!ctm) {
      return null;
    }
    const point = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
    return { x: point.x, y: point.y };
  };

  const commit = (updates: PoseUpdate[], message: string) => {
    setOptimistic({
      base: devices,
      poses: { ...pending, ...Object.fromEntries(updates.map((u) => [u.id, u.pose])) },
    });
    onCommit(updates);
    setAnnouncement(message);
  };

  const commitOne = (device: RoomDevice, pose: Pose, verb: string) => {
    commit([{ id: device.id, pose }], `${device.label} を${verb}: ${describePose(pose)}`);
  };

  return (
    <section className={styles.root} aria-labelledby={headingId}>
      <h2 id={headingId} className={styles.heading}>
        端末の配置
      </h2>
      <p id={helpId} className={styles.help}>
        実際に机に並べた位置に合わせて、四角をドラッグしてください。緑の線の部分をボールが通り抜けます。キーボードでは四角を選んで矢印キーで
        {MOVE_STEP_MM} mm (Shift を押しながらで {FINE_STEP_MM} mm) 動かし、R キーで 90
        度回転できます。
      </p>
      <svg
        ref={svgRef}
        className={styles.canvas}
        viewBox={`${bounds.minX} ${bounds.minY} ${bounds.maxX - bounds.minX} ${bounds.maxY - bounds.minY}`}
        aria-label="端末の配置図"
        role="group"
      >
        {shown.map((device) => {
          const original = devices.find((d) => d.id === device.id) ?? device;
          const isSelf = device.id === selfId;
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
                const start = toSvgPoint(event.clientX, event.clientY);
                if (!start) {
                  return;
                }
                event.currentTarget.setPointerCapture(event.pointerId);
                setDrag({
                  current: device.pose,
                  id: device.id,
                  origin: device.pose,
                  start,
                  viewBox: bounds,
                });
              }}
              onPointerMove={(event) => {
                const point = toSvgPoint(event.clientX, event.clientY);
                if (!drag || drag.id !== device.id || !point) {
                  return;
                }
                setDrag({
                  ...drag,
                  current: {
                    ...drag.origin,
                    x: drag.origin.x + point.x - drag.start.x,
                    y: drag.origin.y + point.y - drag.start.y,
                  },
                });
              }}
              onPointerUp={() => {
                if (drag?.id === device.id) {
                  commitOne(original, drag.current, "移動しました");
                  setDrag(null);
                }
              }}
              onPointerCancel={() => {
                setDrag(null);
              }}
              onKeyDown={(event) => {
                const delta = ARROW_DELTAS[event.key];
                if (delta) {
                  event.preventDefault();
                  const step = event.shiftKey ? FINE_STEP_MM : MOVE_STEP_MM;
                  commitOne(
                    original,
                    {
                      ...device.pose,
                      x: device.pose.x + delta.x * step,
                      y: device.pose.y + delta.y * step,
                    },
                    "移動しました",
                  );
                } else if (event.key === "r" || event.key === "R") {
                  event.preventDefault();
                  commitOne(
                    original,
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
        <button
          type="button"
          onClick={() => {
            commit(arrangeInRow(devices), "すべての端末を横一列に並べました");
          }}
        >
          横一列に並べる
        </button>
      </div>
      <ul className={styles.list} aria-label="端末の一覧">
        {shown.map((device) => {
          const original = devices.find((d) => d.id === device.id) ?? device;
          return (
            <li key={device.id} className={styles.item}>
              <span>
                {device.label}
                {device.id === selfId ? " (この端末)" : ""}
                {device.holdsBall ? " ・ボールあり" : ""}
              </span>
              <span className={styles.itemActions}>
                <button
                  type="button"
                  aria-label={`${device.label} を左に 90 度回転`}
                  onClick={() => {
                    commitOne(original, rotateQuarter(device.pose, -1), "回転しました");
                  }}
                >
                  ⟲ 90°
                </button>
                <button
                  type="button"
                  aria-label={`${device.label} を右に 90 度回転`}
                  onClick={() => {
                    commitOne(original, rotateQuarter(device.pose, 1), "回転しました");
                  }}
                >
                  ⟳ 90°
                </button>
              </span>
            </li>
          );
        })}
      </ul>
      <p role="status" className={styles.status}>
        {announcement}
      </p>
    </section>
  );
};
