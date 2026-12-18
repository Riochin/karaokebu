import { useState } from "react";

import styles from "#/pages/puzzle/ui/CardCalibration/CardCalibration.module.css";
import { Button } from "#/shared/ui/index.ts";

type CardCalibrationProps = {
  initialWidthPx: number;
  onConfirm: (cardWidthPx: number) => void;
};

export const CardCalibration = ({ initialWidthPx, onConfirm }: CardCalibrationProps) => {
  const [widthPx, setWidthPx] = useState(initialWidthPx);
  return (
    <div className={styles.root}>
      <p className={styles.guide}>
        Place a card, such as a transit card, sideways against the left edge of the box. Then adjust
        the width until the right edges line up.
      </p>
      <div className={styles.card} style={{ width: `${widthPx}px` }} aria-hidden="true" />
      <label className={styles.field}>
        Box width
        <input
          className={styles.slider}
          type="range"
          min={200}
          max={Math.max(260, Math.floor(window.innerWidth - 16))}
          step={0.5}
          value={widthPx}
          onChange={(event) => {
            setWidthPx(Number(event.currentTarget.value));
          }}
        />
      </label>
      <Button
        variant="primary"
        onClick={() => {
          onConfirm(widthPx);
        }}
      >
        Use this width
      </Button>
    </div>
  );
};
