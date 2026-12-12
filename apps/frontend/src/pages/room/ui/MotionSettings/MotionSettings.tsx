import { Button, Checkbox, Hint, Section } from "#/shared/ui/index.ts";

import type { MotionPermission, RoomClient, RoomSettings } from "#/pages/room/model/room-client.ts";

type Props = {
  client: RoomClient;
  settings: RoomSettings;
  permission: MotionPermission;
};

const PERMISSION_MESSAGES: Record<MotionPermission, string> = {
  denied: "傾きセンサーが許可されませんでした。画面を指ではじいて遊べます。",
  granted: "",
  prompt: "",
  unsupported:
    "この端末やブラウザでは傾きセンサーを使えません (HTTPS で開く必要があります)。画面を指ではじいて遊べます。",
};

export const MotionSettings = ({ client, settings, permission }: Props) => (
  <Section title="操作" align="start">
    <Hint>画面を指ではじくか、画面右下の矢印ボタンでもボールを動かせます。</Hint>
    <Checkbox
      checked={settings.motionEnabled}
      onChange={(motionEnabled) => {
        client.updateSettings({ motionEnabled });
      }}
    >
      端末を傾けてボールを動かす
    </Checkbox>
    {settings.motionEnabled && permission === "prompt" && (
      <Button
        onClick={() => {
          client.requestMotionPermission();
        }}
      >
        傾きセンサーの使用を許可する
      </Button>
    )}
    {settings.motionEnabled && PERMISSION_MESSAGES[permission] && (
      <Hint>{PERMISSION_MESSAGES[permission]}</Hint>
    )}
    <Checkbox
      checked={settings.motionInvert}
      disabled={!settings.motionEnabled}
      onChange={(motionInvert) => {
        client.updateSettings({ motionInvert });
      }}
    >
      傾きの向きを反転する (傾けた向きと逆に転がるとき)
    </Checkbox>
  </Section>
);
