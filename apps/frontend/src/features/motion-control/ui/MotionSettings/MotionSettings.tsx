import { Button, Checkbox, Hint, Section } from "#/shared/ui/index.ts";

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
}: Props) => (
  <Section title="操作" align="start">
    <Hint>画面を指ではじくか、画面右下の矢印ボタンでもボールを動かせます。</Hint>
    <Checkbox checked={enabled} onChange={onEnabledChange}>
      端末を傾けてボールを動かす
    </Checkbox>
    {enabled && permission === "prompt" && (
      <Button onClick={onRequestPermission}>傾きセンサーの使用を許可する</Button>
    )}
    {enabled && PERMISSION_MESSAGES[permission] && <Hint>{PERMISSION_MESSAGES[permission]}</Hint>}
    <Checkbox checked={invert} disabled={!enabled} onChange={onInvertChange}>
      傾きの向きを反転する (傾けた向きと逆に転がるとき)
    </Checkbox>
  </Section>
);
