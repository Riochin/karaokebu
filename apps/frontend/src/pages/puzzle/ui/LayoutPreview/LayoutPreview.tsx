import { useId } from "react";

import { previewShapes } from "#/pages/puzzle/model/preview.ts";
import styles from "#/pages/puzzle/ui/LayoutPreview/LayoutPreview.module.css";

import type { Placement, RoomTile } from "tiling-puzzle";

type LayoutPreviewProps = {
  placements: readonly Placement[];
  tiles: readonly RoomTile[];
  imageUrl: string | null;
};

export const LayoutPreview = ({ placements, tiles, imageUrl }: LayoutPreviewProps) => {
  const clipId = useId();
  const { bodies, views, shapes, viewBox } = previewShapes(placements, tiles);
  return (
    <figure className={styles.root}>
      <svg
        className={styles.svg}
        viewBox={viewBox}
        role="img"
        aria-label={`正解の配置 (${shapes.length} 台)`}
      >
        <defs>
          <clipPath id={clipId}>
            {shapes.map((s) => (
              <rect
                key={s.id}
                x={s.view.x}
                y={s.view.y}
                width={s.view.width}
                height={s.view.height}
              />
            ))}
          </clipPath>
        </defs>
        {shapes.map((s) => (
          <rect
            key={s.id}
            className={s.connected ? styles.body : styles.bodyOffline}
            x={s.body.x}
            y={s.body.y}
            width={s.body.width}
            height={s.body.height}
            rx={6}
          />
        ))}
        {imageUrl && (
          <image
            href={imageUrl}
            x={views.x}
            y={views.y}
            width={views.width}
            height={views.height}
            preserveAspectRatio="xMidYMid slice"
            clipPath={`url(#${clipId})`}
          />
        )}
        {shapes.map((s) => (
          <g key={s.id}>
            <line className={styles.marker} {...s.marker} />
            <text
              className={styles.label}
              x={s.body.x + s.body.width / 2}
              y={s.body.y + s.body.height / 2}
              textAnchor="middle"
              dominantBaseline="middle"
            >
              {s.label}
            </text>
          </g>
        ))}
      </svg>
      <figcaption className={styles.caption}>
        オレンジの線が各端末の上端 (カメラ側) です。{shapes.length} 台を {Math.round(bodies.width)}{" "}
        × {Math.round(bodies.height)} mm に並べます。
      </figcaption>
    </figure>
  );
};
