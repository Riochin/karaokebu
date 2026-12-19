import styles from "#/pages/puzzle-admin/ui/PlayoutDelayField/PlayoutDelayField.module.css";

type PlayoutDelayFieldProps = {
  delayMs: number;
  onChange: (delayMs: number) => void;
};

export const PlayoutDelayField = ({ delayMs, onChange }: PlayoutDelayFieldProps) => (
  <label className={styles.field}>
    Playout delay (dev only)
    <select
      className={styles.select}
      value={delayMs}
      onChange={(event) => {
        onChange(Number(event.currentTarget.value));
      }}
    >
      {[0, 250, 500, 1000, 1500, 2000, 3000, 4000, 5000].map((ms) => (
        <option key={ms} value={ms}>
          {ms / 1000} s
        </option>
      ))}
    </select>
  </label>
);
