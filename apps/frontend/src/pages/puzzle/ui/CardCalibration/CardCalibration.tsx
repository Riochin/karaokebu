import { useState } from "react";

import { ArrowsHorizontalIcon, MinusIcon, PlusIcon } from "@phosphor-icons/react";

import { cardWidthForKey, clampCardWidth } from "#/pages/puzzle/model/device-catalog.ts";
import styles from "#/pages/puzzle/ui/CardCalibration/CardCalibration.module.css";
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
        Hold a card upright in the corner, then touch the screen at its right edge.
      </p>
      <div
        className={styles.stage}
        role="slider"
        tabIndex={0}
        aria-label="Card width"
        aria-valuemin={0}
        aria-valuemax={Math.round(window.innerWidth)}
        aria-valuenow={Math.round(widthPx)}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          setWidthPx(
            clampCardWidth(
              event.clientX - event.currentTarget.getBoundingClientRect().left,
              event.currentTarget.clientWidth,
            ),
          );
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
          <span className={styles.handle}>
            <ArrowsHorizontalIcon weight="bold" aria-hidden="true" />
          </span>
        </div>
      </div>
      <div className={styles.controls}>
        <Button
          aria-label="Narrower"
          onClick={() => {
            setWidthPx(clampCardWidth(widthPx - 1, window.innerWidth));
          }}
        >
          <MinusIcon weight="bold" aria-hidden="true" />
        </Button>
        <Button
          variant="primary"
          onClick={() => {
            onConfirm(widthPx);
          }}
        >
          Done
        </Button>
        <Button
          aria-label="Wider"
          onClick={() => {
            setWidthPx(clampCardWidth(widthPx + 1, window.innerWidth));
          }}
        >
          <PlusIcon weight="bold" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
};
