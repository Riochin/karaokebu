import { useId, type CSSProperties } from "react";

import { ClayBadge } from "#/shared/ui/index.ts";
import styles from "#/widgets/how-to-play/ui/HowToPlay/HowToPlay.module.css";

type Piece = {
  device: { width: number; height: number };
  turn: 0 | 90 | -90;
  y: number;
};

type Scene = { mark: "cross" | "check"; pieces: [Piece, Piece] };

const SMALL_PHONE = { height: 80, width: 44 };
const PHONE = { height: 86, width: 48 };
const LARGE_PHONE = { height: 108, width: 62 };
const TABLET = { height: 122, width: 92 };

const CYCLE_SECONDS = 7.2;
const APPROACH = 14;

const SCENES: Scene[] = [
  {
    mark: "cross",
    pieces: [
      { device: PHONE, turn: -90, y: 0 },
      { device: TABLET, turn: 0, y: 0 },
    ],
  },
  {
    mark: "check",
    pieces: [
      { device: SMALL_PHONE, turn: -90, y: 0 },
      { device: LARGE_PHONE, turn: 90, y: 0 },
    ],
  },
  {
    mark: "cross",
    pieces: [
      { device: LARGE_PHONE, turn: -90, y: -16 },
      { device: SMALL_PHONE, turn: 90, y: 16 },
    ],
  },
];

export const HowToPlay = () => {
  const bodyId = useId();
  const screenId = useId();

  return (
    <div className={styles.guide}>
      <div className={styles.marks}>
        {SCENES.map((scene, index) => (
          <span
            key={scene.pieces[0].y + scene.mark}
            className={scene.mark === "check" ? styles.matchedMark : styles.mark}
            style={{ animationDelay: `${(index * CYCLE_SECONDS) / SCENES.length}s` }}
          >
            <ClayBadge tone={scene.mark === "check" ? "success" : "danger"} icon={scene.mark} />
          </span>
        ))}
      </div>
      <svg
        className={styles.figure}
        viewBox="-152 -62 304 124"
        role="img"
        aria-label="Two devices of different sizes slide together from the left and the right, one pair after another. A cross appears when one is turned the wrong way or when they are slid apart along the edge, and a check mark appears when the picture lines up."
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
        {SCENES.flatMap((scene, index) =>
          scene.pieces.map(({ device, turn, y }, slot) => {
            const side = slot === 0 ? -1 : 1;
            const near = (side * (turn === 0 ? device.width : device.height)) / 2;
            return (
              <g
                key={`${index} ${side}`}
                className={scene.mark === "check" ? styles.matched : styles.visitor}
                style={
                  {
                    "--far": `${near + side * APPROACH}px ${y}px`,
                    "--near": `${near}px ${y}px`,
                    "--turn": `${turn}deg`,
                    animationDelay: `${(index * CYCLE_SECONDS) / SCENES.length}s`,
                  } as CSSProperties
                }
              >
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
                <path
                  className={styles.picture}
                  d={`M-18 ${device.height / 2 - 4}a18 18 0 0 1 36 0z`}
                />
              </g>
            );
          }),
        )}
        {SCENES.flatMap((scene, index) =>
          [-1, 1].map((side) => (
            <circle
              key={`${index} ${side}`}
              className={styles.finger}
              r={7}
              style={
                {
                  "--from": `${side * 26}px ${(scene.pieces[0].y + scene.pieces[1].y) / 2}px`,
                  "--to": `${side * 11}px ${(scene.pieces[0].y + scene.pieces[1].y) / 2}px`,
                  animationDelay: `${(index * CYCLE_SECONDS) / SCENES.length}s`,
                } as CSSProperties
              }
            />
          )),
        )}
      </svg>
    </div>
  );
};
