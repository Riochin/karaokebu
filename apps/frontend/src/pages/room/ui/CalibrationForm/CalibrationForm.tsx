import { useActionState, useId } from "react";

import { SCREEN_WIDTH_RANGE_MM, type RoomClient } from "#/pages/room/model/room-client.ts";
import styles from "#/pages/room/ui/CalibrationForm/CalibrationForm.module.css";
import { Button, Hint, LiveStatus, Section } from "#/shared/ui/index.ts";

type CalibrationFormProps = {
  client: RoomClient;
  mmPerPx: number;
  viewportWidthPx: number;
};

export const CalibrationForm = ({ client, mmPerPx, viewportWidthPx }: CalibrationFormProps) => {
  const inputId = useId();
  const hintId = useId();
  const currentWidthMm = Math.round(mmPerPx * viewportWidthPx);
  const [message, calibrateAction] = useActionState(
    (_previous: string, formData: FormData) => client.calibrate(Number(formData.get("widthMm"))),
    "",
  );

  return (
    <Section title="画面の大きさを合わせる">
      <form className={styles.form} action={calibrateAction}>
        <label htmlFor={inputId}>画面の横幅 (mm)</label>
        <Hint id={hintId}>
          定規を画面に当てて、表示されている部分の左端から右端までの長さを mm
          で測って入力してください。端末ごとに画面の細かさが違うため、ボールが端末の間を同じ速さで動くように合わせます。
        </Hint>
        <div className={styles.row}>
          <input
            id={inputId}
            className={styles.input}
            key={currentWidthMm}
            name="widthMm"
            type="number"
            inputMode="decimal"
            min={SCREEN_WIDTH_RANGE_MM.min}
            max={SCREEN_WIDTH_RANGE_MM.max}
            step="0.5"
            defaultValue={currentWidthMm}
            aria-describedby={hintId}
            required
          />
          <Button type="submit">反映</Button>
        </div>
      </form>
      <LiveStatus>{message}</LiveStatus>
      <figure className={styles.reference}>
        <div className={styles.bar} style={{ width: `${50 / mmPerPx}px` }} />
        <figcaption>この線が 50 mm になっていれば合っています (確認用)</figcaption>
      </figure>
    </Section>
  );
};
