import { useId, type CSSProperties } from "react";

import styles from "#/pages/puzzle-tile/ui/HowToPlay/HowToPlay.module.css";
import { ClayBadge } from "#/shared/ui/index.ts";

type HowToPlayProps = {
  phones: 2 | 3;
};

export const HowToPlay = ({ phones }: HowToPlayProps) => {
  const bodyId = useId();
  const screenId = useId();
  const scenes = (
    phones === 2
      ? [
          { mark: "cross", side: -1, y: 22 },
          { mark: "cross", side: 1, y: 0 },
          { mark: "cross", side: 1, y: -22 },
          { mark: "check", side: 1, y: 22 },
        ]
      : [
          { mark: "cross", side: 1, y: 0 },
          { mark: "check", side: 1, y: 22 },
          { mark: "cross", side: -1, y: 22 },
          { mark: "check", side: -1, y: -22 },
        ]
  ) satisfies { mark: "cross" | "check"; side: number; y: number }[];

  return (
    <div className={phones === 2 ? styles.two : styles.three}>
      <div className={styles.marks}>
        {scenes.map((scene, index) => (
          <span
            key={`${scene.side} ${scene.y}`}
            className={styles.mark}
            style={{ animationDelay: `${index * 3.5}s` }}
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
            ? "A phone is put against another one at different sides and angles. A cross appears each time the picture doesn't line up, and a check mark appears when it does."
            : "Two phones are put against a third one, one after the other, at different sides and angles. Each phone gets a cross while its picture doesn't line up, and a check mark when it does."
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
          { className: styles.first, height: 100, width: 56 },
          { className: styles.second, height: 86, width: 48 },
          { className: styles.third, height: 108, width: 62 },
        ]
          .slice(0, phones)
          .map((phone) => (
            <g key={phone.className} className={phone.className}>
              <rect
                x={-phone.width / 2}
                y={-phone.height / 2}
                width={phone.width}
                height={phone.height}
                rx={11}
                fill={`url(#${bodyId})`}
              />
              <rect
                x={-phone.width / 2 + 4}
                y={-phone.height / 2 + 4}
                width={phone.width - 8}
                height={phone.height - 8}
                rx={7}
                fill={`url(#${screenId})`}
              />
              {phone.className === styles.first ? (
                <>
                  <path className={styles.picture} d="M24 4a18 18 0 0 0 0 36z" />
                  {phones === 3 && (
                    <path className={styles.picture} d="M-24-40a18 18 0 0 1 0 36z" />
                  )}
                </>
              ) : (
                <path
                  className={styles.picture}
                  d={`M-18 ${phone.height / 2 - 4}a18 18 0 0 1 36 0z`}
                />
              )}
            </g>
          ))}
        {scenes.map((scene, index) =>
          [
            { from: 4, to: 18 },
            { from: 52, to: 38 },
          ].map((finger) => (
            <circle
              key={`${scene.side} ${scene.y} ${finger.from}`}
              className={styles.finger}
              r={7}
              style={
                {
                  "--from": `${scene.side * finger.from}px ${scene.y}px`,
                  "--to": `${scene.side * finger.to}px ${scene.y}px`,
                  animationDelay: `${index * 3.5}s`,
                } as CSSProperties
              }
            />
          )),
        )}
      </svg>
    </div>
  );
};
