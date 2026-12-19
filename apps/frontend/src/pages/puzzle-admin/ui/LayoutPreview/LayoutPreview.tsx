import { useId } from "react";

import { previewShapes } from "#/pages/puzzle-admin/model/preview.ts";
import styles from "#/pages/puzzle-admin/ui/LayoutPreview/LayoutPreview.module.css";

import type { Placement } from "tiling-puzzle";
import type { RoomTile } from "websocket-contract";

type LayoutPreviewProps = {
  placements: readonly Placement[];
  tiles: readonly RoomTile[];
  imageUrl: string | null;
};

export const LayoutPreview = ({ placements, tiles, imageUrl }: LayoutPreviewProps) => {
  const clipId = useId();
  const { views, shapes, viewBox } = previewShapes(placements, tiles);
  return (
    <svg
      className={styles.svg}
      viewBox={viewBox}
      role="img"
      aria-label={`Solution layout (${shapes.length} phones)`}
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
          <line className={styles.markerEdge} {...s.marker} />
          <line className={styles.marker} {...s.marker} />
        </g>
      ))}
    </svg>
  );
};
