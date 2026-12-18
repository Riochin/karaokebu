import styles from "#/pages/room/ui/PushControls/PushControls.module.css";
import { Button } from "#/shared/ui/index.ts";

import type { RoomClient } from "#/pages/room/model/room-client.ts";

type PushControlsProps = {
  client: RoomClient;
  disabled: boolean;
};

export const PushControls = ({ client, disabled }: PushControlsProps) => (
  <div className={styles.root} role="group" aria-label="Push the ball">
    {[
      { area: styles.up, label: "Push the ball up", symbol: "↑", x: 0, y: -250 },
      { area: styles.left, label: "Push the ball left", symbol: "←", x: -250, y: 0 },
      { area: styles.right, label: "Push the ball right", symbol: "→", x: 250, y: 0 },
      { area: styles.down, label: "Push the ball down", symbol: "↓", x: 0, y: 250 },
    ].map(({ area, label, symbol, x, y }) => (
      <Button
        key={label}
        className={`${styles.button} ${area}`}
        aria-label={label}
        disabled={disabled}
        onClick={() => {
          client.push({ x, y });
        }}
      >
        {symbol}
      </Button>
    ))}
  </div>
);
