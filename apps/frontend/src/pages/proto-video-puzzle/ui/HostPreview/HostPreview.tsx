import { mountHostPreviewCanvas } from "#/pages/proto-video-puzzle/lib/draw-puzzle.ts";
import styles from "#/pages/proto-video-puzzle/ui/HostPreview/HostPreview.module.css";

import type { VideoPuzzleStore } from "#/pages/proto-video-puzzle/model/puzzle-store.ts";

export type HostPreviewProps = {
  store: VideoPuzzleStore;
};

export const HostPreview = ({ store }: HostPreviewProps) => (
  <figure className={styles.root}>
    <canvas
      ref={(element) => (element ? mountHostPreviewCanvas(element, store) : () => {})}
      className={styles.canvas}
    />
    <figcaption className={styles.caption}>
      ホスト端末が撮影した映像と、GPU VM が各端末用に切り出している crop 領域 (黄色の枠)
    </figcaption>
  </figure>
);
