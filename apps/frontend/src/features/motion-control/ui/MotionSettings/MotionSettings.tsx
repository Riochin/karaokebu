import { useId } from "react";

import styles from "#/features/motion-control/ui/MotionSettings/MotionSettings.module.css";

import type { MotionPermission } from "#/features/motion-control/lib/use-motion-gravity.ts";

type Props = {
  enabled: boolean;
  invert: boolean;
  permission: MotionPermission;
  onEnabledChange: (enabled: boolean) => void;
  onInvertChange: (invert: boolean) => void;
  onRequestPermission: () => void;
};

const PERMISSION_MESSAGES: Record<MotionPermission, string> = {
  checking: "",
  denied: "傾きセンサーが許可されませんでした。画面を指ではじいて遊べます。",
  granted: "",
  prompt: "",
  unsupported:
    "この端末やブラウザでは傾きセンサーを使えません (HTTPS で開く必要があります)。画面を指ではじいて遊べます。",
};

export const MotionSettings = ({
  enabled,
  invert,
  permission,
  onEnabledChange,
  onInvertChange,
  onRequestPermission,
}: Props) => {
  const headingId = useId();
  return (
    <section className={styles.root} aria-labelledby={headingId}>
      <h2 id={headingId} className={styles.heading}>
        操作
      </h2>
      <p className={styles.hint}>
        画面を指ではじくか、画面右下の矢印ボタンでもボールを動かせます。
      </p>
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={enabled}
          onChange={(event) => {
            onEnabledChange(event.currentTarget.checked);
          }}
        />
        端末を傾けてボールを動かす
      </label>
      {enabled && permission === "prompt" && (
        <button type="button" onClick={onRequestPermission}>
          傾きセンサーの使用を許可する
        </button>
      )}
      {enabled && PERMISSION_MESSAGES[permission] && (
        <p className={styles.hint}>{PERMISSION_MESSAGES[permission]}</p>
      )}
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={invert}
          disabled={!enabled}
          onChange={(event) => {
            onInvertChange(event.currentTarget.checked);
          }}
        />
        傾きの向きを反転する (傾けた向きと逆に転がるとき)
      </label>
    </section>
  );
};
