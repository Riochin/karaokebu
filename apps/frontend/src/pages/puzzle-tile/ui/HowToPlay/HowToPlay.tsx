import { useId, type CSSProperties } from "react";

import styles from "#/pages/puzzle-tile/ui/HowToPlay/HowToPlay.module.css";
import { ClayBadge } from "#/shared/ui/index.ts";

type HowToPlayProps = {
  phones: 2 | 3;
};

type Scene = {
  device: { width: number; height: number };
  fingersApart?: number;
  mark: "cross" | "check";
  side: 1 | -1;
  stays?: boolean;
  turn: 0 | 90 | -90;
  y: number;
};

const HOST = { height: 100, width: 56 };
const SMALL_PHONE = { height: 80, width: 44 };
const PHONE = { height: 86, width: 48 };
const LARGE_PHONE = { height: 108, width: 62 };
const TABLET = { height: 122, width: 92 };

const SCENE_SECONDS = 3.5;
const APPROACH = 14;

const SCENES: Record<HowToPlayProps["phones"], Scene[]> = {
  2: [
    { device: SMALL_PHONE, mark: "cross", side: -1, turn: -90, y: 22 },
    { device: TABLET, mark: "cross", side: 1, turn: 0, y: 0 },
    { device: LARGE_PHONE, fingersApart: 32, mark: "cross", side: 1, turn: 90, y: 22 },
    { device: PHONE, mark: "check", side: 1, turn: 90, y: 22 },
  ],
  3: [
    { device: LARGE_PHONE, mark: "cross", side: 1, turn: 0, y: 0 },
    { device: SMALL_PHONE, mark: "check", side: 1, stays: true, turn: 90, y: 22 },
    { device: PHONE, fingersApart: 32, mark: "cross", side: -1, turn: -90, y: -22 },
    { device: TABLET, mark: "check", side: -1, turn: -90, y: -22 },
  ],
};

const sceneKey = ({ mark, side, y }: Scene) => `${side} ${y} ${mark}`;

const nearX = ({ device, side, turn }: Scene) =>
  side * (HOST.width / 2 + (turn === 0 ? device.width : device.height) / 2);

export const HowToPlay = ({ phones }: HowToPlayProps) => {
  const bodyId = useId();
  const screenId = useId();
  const scenes = SCENES[phones];

  return (
    <div className={styles.guide}>
      <div className={styles.marks}>
        {scenes.map((scene, index) => (
          <span
            key={sceneKey(scene)}
            className={styles.mark}
            style={{ animationDelay: `${index * SCENE_SECONDS}s` }}
          >
            <ClayBadge tone={scene.mark === "check" ? "success" : "danger"} icon={scene.mark} />
          </span>
        ))}
      </div>
      <svg
        className={styles.figure}
        viewBox="-152 -60 304 124"
        role="img"
        aria-label={
          phones === 2
            ? "Phones and tablets of different sizes are put against a phone, one after another, at different sides and angles. A cross appears each time the picture doesn't line up or the two fingers pinch at different spots, and a check mark appears when the picture lines up and the fingers pinch at the same spot."
            : "Phones and tablets of different sizes are put against a phone, one after another, at different sides and angles. Each one gets a cross when its picture doesn't line up or the two fingers pinch at different spots, and a check mark when the picture lines up and the fingers pinch at the same spot."
        }
      >
        <defs>
          <linearGradient id={bodyId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className={styles.bodyTop} />
            <stop offset="1" className={styles.bodyBottom} />
          </linearGradient>
          <linearGradient id={screenId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" className={styles.screenStart} />
            <stop offset="1" className={styles.screenEnd} />
          </linearGradient>
        </defs>
        {[
          { className: styles.host, device: HOST, key: "host", style: undefined },
          ...scenes.map((scene, index) => ({
            className:
              scene.mark === "cross"
                ? styles.visitor
                : scene.stays
                  ? styles.resident
                  : styles.matched,
            device: scene.device,
            key: sceneKey(scene),
            style: {
              "--far": `${nearX(scene) + scene.side * APPROACH}px ${scene.y}px`,
              "--near": `${nearX(scene)}px ${scene.y}px`,
              "--turn": `${scene.turn}deg`,
              animationDelay: `${index * SCENE_SECONDS}s`,
            } as CSSProperties,
          })),
        ].map(({ className, device, key, style }) => (
          <g key={key} className={className} style={style}>
            <rect
              x={-device.width / 2}
              y={-device.height / 2}
              width={device.width}
              height={device.height}
              rx={11}
              fill={`url(#${bodyId})`}
            />
            <rect
              x={-device.width / 2 + 4}
              y={-device.height / 2 + 4}
              width={device.width - 8}
              height={device.height - 8}
              rx={7}
              fill={`url(#${screenId})`}
            />
            {key === "host" ? (
              <>
                <path className={styles.picture} d="M24 4a18 18 0 0 0 0 36z" />
                {phones === 3 && <path className={styles.picture} d="M-24-40a18 18 0 0 1 0 36z" />}
              </>
            ) : (
              <path
                className={styles.picture}
                d={`M-18 ${device.height / 2 - 4}a18 18 0 0 1 36 0z`}
              />
            )}
          </g>
        ))}
        {scenes.map((scene, index) =>
          [
            { from: 4, to: 18, y: scene.y - (scene.fingersApart ?? 0) / 2 },
            { from: 52, to: 38, y: scene.y + (scene.fingersApart ?? 0) / 2 },
          ].map((finger) => (
            <circle
              key={`${sceneKey(scene)} ${finger.from}`}
              className={styles.finger}
              r={7}
              style={
                {
                  "--from": `${scene.side * finger.from}px ${finger.y}px`,
                  "--to": `${scene.side * finger.to}px ${finger.y}px`,
                  animationDelay: `${index * SCENE_SECONDS}s`,
                } as CSSProperties
              }
            />
          )),
        )}
      </svg>
    </div>
  );
};
