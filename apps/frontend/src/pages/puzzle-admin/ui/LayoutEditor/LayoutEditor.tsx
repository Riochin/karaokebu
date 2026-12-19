import { useState } from "react";

import { ArrowClockwiseIcon, CheckIcon, XIcon } from "@phosphor-icons/react";

import {
  arrangementProblems,
  dragTile,
  dropTile,
  grabTile,
  rotateSelected,
  startArrangement,
} from "#/pages/puzzle-admin/model/arrange.ts";
import { previewShapes } from "#/pages/puzzle-admin/model/preview.ts";
import styles from "#/pages/puzzle-admin/ui/LayoutEditor/LayoutEditor.module.css";
import { Button, LiveStatus } from "#/shared/ui/index.ts";

import type { Placement, Size } from "tiling-puzzle";
import type { RoomTile } from "websocket-contract";

type LayoutEditorProps = {
  source: Size;
  placements: readonly Placement[];
  tiles: readonly RoomTile[];
  onDone: (placements: readonly Placement[]) => void;
  onCancel: () => void;
};

export const LayoutEditor = ({
  source,
  placements,
  tiles,
  onDone,
  onCancel,
}: LayoutEditorProps) => {
  const [arrangement, setArrangement] = useState(() => startArrangement(source, placements, tiles));
  const { frame } = arrangement;
  const problems = arrangementProblems(arrangement, tiles);
  const { shapes } = previewShapes(arrangement.placements, tiles);

  return (
    <>
      <svg
        className={styles.canvas}
        viewBox={`${frame.x} ${frame.y} ${frame.width} ${frame.height}`}
        role="group"
        aria-label="Drag the phones to move them"
      >
        {shapes.map((shape) => (
          <g
            key={shape.id}
            className={styles.phone}
            data-problem={problems.has(shape.id) ? "" : undefined}
            data-selected={arrangement.selected === shape.id ? "" : undefined}
            data-dragging={arrangement.drag?.id === shape.id ? "" : undefined}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              setArrangement(
                grabTile(arrangement, shape.id, { x: event.clientX, y: event.clientY }),
              );
            }}
            onPointerMove={(event) => {
              const width = event.currentTarget.ownerSVGElement?.getBoundingClientRect().width;
              if (width) {
                setArrangement(
                  dragTile(arrangement, tiles, {
                    mmPerPx: frame.width / width,
                    to: { x: event.clientX, y: event.clientY },
                  }),
                );
              }
            }}
            onPointerUp={() => {
              setArrangement(dropTile(arrangement));
            }}
            onPointerCancel={() => {
              setArrangement(dropTile(arrangement));
            }}
          >
            <rect
              className={styles.body}
              x={shape.body.x}
              y={shape.body.y}
              width={shape.body.width}
              height={shape.body.height}
              rx={6}
            />
            <rect
              className={styles.view}
              x={shape.view.x}
              y={shape.view.y}
              width={shape.view.width}
              height={shape.view.height}
            />
            <line className={styles.marker} {...shape.marker} />
          </g>
        ))}
      </svg>
      <div className={styles.toolbar}>
        <Button
          className={styles.tool}
          aria-label="Turn the selected phone"
          disabled={arrangement.selected === null}
          onClick={() => {
            setArrangement(rotateSelected(arrangement, tiles));
          }}
        >
          <ArrowClockwiseIcon weight="bold" aria-hidden="true" />
        </Button>
        <Button
          className={styles.tool}
          aria-label="Cancel"
          onClick={() => {
            onCancel();
          }}
        >
          <XIcon weight="bold" aria-hidden="true" />
        </Button>
        <Button
          variant="primary"
          className={styles.tool}
          aria-label="Use this layout"
          disabled={problems.size > 0}
          onClick={() => {
            onDone(arrangement.placements);
          }}
        >
          <CheckIcon weight="bold" aria-hidden="true" />
        </Button>
      </div>
      <LiveStatus className={styles.status}>
        {problems.size > 0
          ? "Phones in red overlap or don't touch the others"
          : "Drag to move. Tap a phone, then turn it"}
      </LiveStatus>
    </>
  );
};
