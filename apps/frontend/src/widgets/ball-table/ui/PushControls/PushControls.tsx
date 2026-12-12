import { Button } from "#/shared/ui/index.ts";
import styles from "#/widgets/ball-table/ui/PushControls/PushControls.module.css";

import type { Vec } from "#/shared/lib/vector/index.ts";

type Props = {
  disabled: boolean;
  onPush: (velocity: Vec) => void;
};

const PUSH_MM_PER_S = 250;

const BUTTONS = [
  { area: styles.up, label: "ボールを上に押す", symbol: "↑", x: 0, y: -1 },
  { area: styles.left, label: "ボールを左に押す", symbol: "←", x: -1, y: 0 },
  { area: styles.right, label: "ボールを右に押す", symbol: "→", x: 1, y: 0 },
  { area: styles.down, label: "ボールを下に押す", symbol: "↓", x: 0, y: 1 },
];

export const PushControls = ({ disabled, onPush }: Props) => (
  <div className={styles.root} role="group" aria-label="ボールを押すボタン">
    {BUTTONS.map((button) => (
      <Button
        key={button.label}
        className={`${styles.button} ${button.area}`}
        aria-label={button.label}
        disabled={disabled}
        onClick={() => {
          onPush({ x: button.x * PUSH_MM_PER_S, y: button.y * PUSH_MM_PER_S });
        }}
      >
        {button.symbol}
      </Button>
    ))}
  </div>
);
