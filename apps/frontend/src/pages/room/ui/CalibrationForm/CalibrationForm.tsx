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
    <Section title="Calibrate the screen size">
      <form className={styles.form} action={calibrateAction}>
        <label htmlFor={inputId}>Screen width (mm)</label>
        <Hint id={hintId}>
          Hold a ruler against the screen and enter the width of the visible area in mm, from the
          left edge to the right edge. Pixel density differs between devices, so this keeps the ball
          moving at the same speed across them.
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
          <Button type="submit">Apply</Button>
        </div>
      </form>
      <LiveStatus>{message}</LiveStatus>
      <figure className={styles.reference}>
        <div className={styles.bar} style={{ width: `${50 / mmPerPx}px` }} />
        <figcaption>If this line measures 50 mm, the calibration is correct</figcaption>
      </figure>
    </Section>
  );
};
