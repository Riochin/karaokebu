import { useId, useState } from "react";

import styles from "#/features/calibration/ui/CalibrationForm/CalibrationForm.module.css";

type Props = {
  mmPerPx: number;
  viewportWidthPx: number;
  onChange: (mmPerPx: number) => void;
};

const REFERENCE_MM = 50;
const MIN_WIDTH_MM = 20;
const MAX_WIDTH_MM = 2000;

export const CalibrationForm = ({ mmPerPx, viewportWidthPx, onChange }: Props) => {
  const inputId = useId();
  const hintId = useId();
  const [message, setMessage] = useState("");
  const currentWidthMm = Math.round(mmPerPx * viewportWidthPx);

  return (
    <section className={styles.root} aria-labelledby={`${inputId}-heading`}>
      <h2 id={`${inputId}-heading`} className={styles.heading}>
        画面の大きさを合わせる
      </h2>
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          const value = new FormData(event.currentTarget).get("widthMm");
          const widthMm = Number(value);
          if (!Number.isFinite(widthMm) || widthMm < MIN_WIDTH_MM || widthMm > MAX_WIDTH_MM) {
            setMessage(`${MIN_WIDTH_MM} から ${MAX_WIDTH_MM} までの数値を入力してください`);
            return;
          }
          onChange(widthMm / viewportWidthPx);
          setMessage(`画面の横幅を ${widthMm} mm にしました`);
        }}
      >
        <label htmlFor={inputId}>画面の横幅 (mm)</label>
        <p id={hintId} className={styles.hint}>
          定規を画面に当てて、表示されている部分の左端から右端までの長さを mm
          で測って入力してください。端末ごとに画面の細かさが違うため、ボールが端末の間を同じ速さで動くように合わせます。
        </p>
        <div className={styles.row}>
          <input
            id={inputId}
            key={currentWidthMm}
            name="widthMm"
            type="number"
            inputMode="decimal"
            min={MIN_WIDTH_MM}
            max={MAX_WIDTH_MM}
            step="0.5"
            defaultValue={currentWidthMm}
            aria-describedby={hintId}
            required
          />
          <button type="submit">反映</button>
        </div>
      </form>
      <p role="status" className={styles.status}>
        {message}
      </p>
      <figure className={styles.reference}>
        <div className={styles.bar} style={{ width: `${REFERENCE_MM / mmPerPx}px` }} />
        <figcaption>この線が {REFERENCE_MM} mm になっていれば合っています (確認用)</figcaption>
      </figure>
    </section>
  );
};
