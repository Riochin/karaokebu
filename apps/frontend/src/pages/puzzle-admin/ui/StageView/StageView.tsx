import { useState, type ReactNode } from "react";

import { CENTERED, dragCrops, type TileCrop, type Vec } from "tiling-puzzle";

import { cropMarks } from "#/pages/puzzle-admin/model/preview.ts";
import styles from "#/pages/puzzle-admin/ui/StageView/StageView.module.css";

import type {
  PublishController,
  PublishSnapshot,
} from "#/pages/puzzle-admin/model/publish-controller.ts";

type StageViewProps = {
  publisher: PublishController;
  publishing: PublishSnapshot;
  label: string;
  crops: boolean;
  children?: ReactNode;
  footer?: ReactNode;
};

export const StageView = ({
  publisher,
  publishing,
  label,
  crops,
  children,
  footer,
}: StageViewProps) => {
  const [drag, setDrag] = useState<{
    anchor: Vec;
    crops: readonly TileCrop[];
    from: Vec | null;
    offset: Vec;
  }>({ anchor: CENTERED, crops: [], from: null, offset: { x: 0, y: 0 } });
  const offset = drag.crops === publishing.crops ? drag.offset : { x: 0, y: 0 };
  const { source } = publishing;
  const aspect = source ? source.width / source.height : 16 / 9;

  return (
    <div className={styles.area}>
      <div
        className={styles.stage}
        style={{
          aspectRatio: aspect,
          width: `min(100cqw, (100cqh - var(--stage-reserve, 0px)) * ${aspect})`,
        }}
        data-camera-off={publishing.kind === "camera" && publishing.paused ? "" : undefined}
      >
        <canvas ref={publisher.attachSourcePreview} className={styles.preview} aria-label={label} />
        {crops && source && publishing.crops.length > 0 && (
          <svg
            className={styles.crops}
            viewBox={`0 0 ${source.width} ${source.height}`}
            role="img"
            aria-label={`Where the ${publishing.crops.length} phones are in the video. Drag to move`}
            data-dragging={drag.from !== null}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              setDrag({
                anchor: publishing.anchor,
                crops: publishing.crops,
                from: { x: event.clientX, y: event.clientY },
                offset: { x: 0, y: 0 },
              });
            }}
            onPointerMove={(event) => {
              const { from } = drag;
              if (!from || drag.crops !== publishing.crops) {
                return;
              }
              const scale = source.width / event.currentTarget.getBoundingClientRect().width;
              const moved = dragCrops(source, publishing.crops, {
                x: (event.clientX - from.x) * scale,
                y: (event.clientY - from.y) * scale,
              });
              setDrag({ ...drag, ...moved });
            }}
            onPointerUp={() => {
              if (!drag.from || drag.crops !== publishing.crops) {
                return;
              }
              setDrag({ ...drag, from: null });
              if (drag.offset.x !== 0 || drag.offset.y !== 0) {
                publisher.moveCrops(drag.anchor);
              }
            }}
            onPointerCancel={() => {
              setDrag({ ...drag, crops: [], from: null });
            }}
          >
            <g transform={`translate(${offset.x} ${offset.y})`}>
              {cropMarks(source, publishing.crops).map((mark) => (
                <g key={mark.track}>
                  <rect {...mark.rect} />
                  <line {...mark.marker} />
                </g>
              ))}
            </g>
          </svg>
        )}
        <div className={styles.actions}>{children}</div>
      </div>
      {footer}
    </div>
  );
};
