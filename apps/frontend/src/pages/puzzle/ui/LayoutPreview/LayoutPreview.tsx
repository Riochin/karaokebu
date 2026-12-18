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
  const { views, shapes, viewBox } = previewShapes(placements, tiles);
  return (
    <figure className={styles.root}>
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
          <line key={s.id} className={styles.marker} {...s.marker} />
        ))}
      </svg>
      <figcaption className={styles.caption}>
        The orange line marks the top of each phone.
      </figcaption>
    </figure>
  );
};
