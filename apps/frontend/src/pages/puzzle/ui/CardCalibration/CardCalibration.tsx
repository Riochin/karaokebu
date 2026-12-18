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
        交通系ICカードなどを横向きで枠の左端にそろえて置き、枠の右端がカードの右端に重なるように幅を合わせてください。
      </p>
      <div className={styles.card} style={{ width: `${widthPx}px` }} aria-hidden="true" />
      <label className={styles.field}>
        枠の幅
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
        この幅で決める
      </Button>
    </div>
  );
};
