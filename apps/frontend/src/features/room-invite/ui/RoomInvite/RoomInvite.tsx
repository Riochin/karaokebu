import { useState } from "react";

import styles from "#/features/room-invite/ui/RoomInvite/RoomInvite.module.css";
import { QrCode } from "#/shared/ui/index.ts";

type Props = {
  roomId: string;
  roomUrl: string;
  deviceCount: number;
};

export const RoomInvite = ({ roomId, roomUrl, deviceCount }: Props) => {
  const [copyMessage, setCopyMessage] = useState("");

  const handleCopy = () => {
    navigator.clipboard.writeText(roomUrl).then(
      () => {
        setCopyMessage("URL をコピーしました");
      },
      () => {
        setCopyMessage("コピーできませんでした。URL を選択してコピーしてください");
      },
    );
  };

  return (
    <section className={styles.root} aria-labelledby="room-invite-heading">
      <h2 id="room-invite-heading" className={styles.heading}>
        部屋に参加する
      </h2>
      <p>
        ほかの端末のカメラで QR コードを読み取るか、URL を開いてください。部屋 <code>{roomId}</code>{" "}
        には今 {deviceCount} 台が接続しています。
      </p>
      <QrCode value={roomUrl} label={`部屋の URL の QR コード: ${roomUrl}`} />
      <p className={styles.url}>{roomUrl}</p>
      <button type="button" onClick={handleCopy}>
        URL をコピー
      </button>
      <p role="status" className={styles.status}>
        {copyMessage}
      </p>
    </section>
  );
};
