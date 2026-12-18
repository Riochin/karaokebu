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
      return "URL copied";
    } catch {
      return "Could not copy. Select the URL and copy it manually";
    }
  }, "");

  return (
    <Section title="Join the room" align="start">
      <p>
        Scan the QR code with the camera on another device, or open the URL. Devices connected to
        room <code>{roomId}</code>: {deviceCount}.
      </p>
      <QrCode value={roomUrl} label={`QR code for the room URL: ${roomUrl}`} />
      <p className={styles.url}>{roomUrl}</p>
      <form action={copyAction}>
        <Button type="submit">Copy URL</Button>
      </form>
      <LiveStatus>{copyMessage}</LiveStatus>
    </Section>
  );
};
