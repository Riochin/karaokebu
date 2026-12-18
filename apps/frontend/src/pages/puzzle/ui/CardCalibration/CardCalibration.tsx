import { useState } from "react";

import { ArrowsHorizontalIcon } from "@phosphor-icons/react";

import { cardWidthForKey, clampCardWidth } from "#/pages/puzzle/model/device-catalog.ts";
import styles from "#/pages/puzzle/ui/CardCalibration/CardCalibration.module.css";
import { StudentIdIcon } from "#/pages/puzzle/ui/StudentIdIcon/index.ts";
import { Button } from "#/shared/ui/index.ts";

type CardCalibrationProps = {
  initialWidthPx: number;
  onConfirm: (cardWidthPx: number) => void;
};

export const CardCalibration = ({ initialWidthPx, onConfirm }: CardCalibrationProps) => {
  const [widthPx, setWidthPx] = useState(() => clampCardWidth(initialWidthPx, window.innerWidth));
  return (
    <div className={styles.root}>
      <p className={styles.guide}>
        Hold your student ID upright on the picture, then touch its right edge.
      </p>
      <div
        className={styles.stage}
        role="slider"
        tabIndex={0}
        aria-label="Card width"
        aria-valuemin={0}
        aria-valuemax={Math.round(window.innerWidth)}
        aria-valuenow={Math.round(widthPx)}
        onClick={(event) => {
          setWidthPx(
            clampCardWidth(
              event.clientX - event.currentTarget.getBoundingClientRect().left,
              event.currentTarget.clientWidth,
            ),
          );
        }}
        onPointerDown={(event) => {
          if (event.target instanceof Element && event.target.closest(`.${styles.handle}`)) {
            event.currentTarget.setPointerCapture(event.pointerId);
          }
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            setWidthPx(
              clampCardWidth(
                event.clientX - event.currentTarget.getBoundingClientRect().left,
                event.currentTarget.clientWidth,
              ),
            );
          }
        }}
        onKeyDown={(event) => {
          const next = cardWidthForKey(event.key, widthPx, event.currentTarget.clientWidth);
          if (next !== null) {
            event.preventDefault();
            setWidthPx(next);
          }
        }}
      >
        <div className={styles.card} style={{ width: `${widthPx}px` }}>
          <StudentIdIcon className={styles.model} />
          <span className={styles.handle}>
            <ArrowsHorizontalIcon weight="bold" aria-hidden="true" />
          </span>
        </div>
      </div>
      <Button
        variant="primary"
        onClick={() => {
          onConfirm(widthPx);
        }}
      >
        Done
      </Button>
    </div>
  );
};
