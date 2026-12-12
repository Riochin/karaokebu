import { useState } from "react";

import styles from "#/pages/puzzle/ui/CardCalibration/CardCalibration.module.css";
import { Button, Section } from "#/shared/ui/index.ts";

type CardCalibrationProps = {
  initialWidthPx: number;
  onConfirm: (cardWidthPx: number) => void;
};

export const CardCalibration = ({ initialWidthPx, onConfirm }: CardCalibrationProps) => {
  const [widthPx, setWidthPx] = useState(initialWidthPx);
  return (
    <Section title="カードを当てて画面の大きさを合わせる" align="start">
      <p>
        クレジットカードや交通系 IC
        カードを横向きにして、左端を緑の枠の左端にそろえて画面に置いてください。枠の右端がカードの右端と重なるように、スライダーで幅を合わせます。
      </p>
      <div className={styles.card} style={{ width: `${widthPx}px` }} aria-hidden="true" />
      <label className={styles.field}>
        枠の幅 ({widthPx.toFixed(1)} px)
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
        onClick={() => {
          onConfirm(widthPx);
        }}
      >
        この幅で決める
      </Button>
    </Section>
  );
};
