import { useActionState } from "react";

import styles from "#/pages/room/ui/RoomInvite/RoomInvite.module.css";
import { Button, LiveStatus, QrCode, Section } from "#/shared/ui/index.ts";

type RoomInviteProps = {
  roomId: string;
  roomUrl: string;
  deviceCount: number;
};

export const RoomInvite = ({ roomId, roomUrl, deviceCount }: RoomInviteProps) => {
  const [copyMessage, copyAction] = useActionState(async () => {
    try {
      await navigator.clipboard.writeText(roomUrl);
      return "URL をコピーしました";
    } catch {
      return "コピーできませんでした。URL を選択してコピーしてください";
    }
  }, "");

  return (
    <Section title="部屋に参加する" align="start">
      <p>
        ほかの端末のカメラで QR コードを読み取るか、URL を開いてください。部屋 <code>{roomId}</code>{" "}
        には今 {deviceCount} 台が接続しています。
      </p>
      <QrCode value={roomUrl} label={`部屋の URL の QR コード: ${roomUrl}`} />
      <p className={styles.url}>{roomUrl}</p>
      <form action={copyAction}>
        <Button type="submit">URL をコピー</Button>
      </form>
      <LiveStatus>{copyMessage}</LiveStatus>
    </Section>
  );
};
