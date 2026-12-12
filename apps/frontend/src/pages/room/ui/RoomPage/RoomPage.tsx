import { useSyncExternalStore } from "react";

import { CalibrationForm } from "#/pages/room/ui/CalibrationForm/index.ts";
import { LayoutEditor } from "#/pages/room/ui/LayoutEditor/index.ts";
import { MotionSettings } from "#/pages/room/ui/MotionSettings/index.ts";
import { PushControls } from "#/pages/room/ui/PushControls/index.ts";
import { RoomInvite } from "#/pages/room/ui/RoomInvite/index.ts";
import styles from "#/pages/room/ui/RoomPage/RoomPage.module.css";
import { Button, Disclosure, Hint, LiveStatus, VisuallyHidden } from "#/shared/ui/index.ts";

import type { ConnectionStatus } from "#/pages/room/api/room-socket.ts";
import type { RoomClient } from "#/pages/room/model/room-client.ts";

type Props = {
  roomId: string;
  roomUrl: string;
  client: RoomClient;
};

const STATUS_TEXT: Record<ConnectionStatus, string> = {
  connecting: "接続しています…",
  open: "接続しました",
  reconnecting: "接続が切れました。再接続しています…",
  rejected: "部屋に入れませんでした (満員か、この端末の ID がほかの接続で使われています)",
  replaced: "同じ端末が別のタブで接続したため、このタブは切断しました",
};

export const RoomPage = ({ roomId, roomUrl, client }: Props) => {
  const room = useSyncExternalStore(client.subscribe, client.getSnapshot);

  return (
    <main className={styles.root}>
      <VisuallyHidden as="h1">ボールを転がす部屋 {roomId}</VisuallyHidden>
      <VisuallyHidden as="p">
        端末を傾けるか、画面を指ではじくとボールが転がります。画面右下の矢印ボタンでも押せます。画面の端の緑の線の部分を通ると、隣の端末へボールが移ります。
      </VisuallyHidden>
      <canvas
        ref={client.attachCanvas}
        className={styles.canvas}
        aria-hidden="true"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          client.trackPointer("down", event);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            client.trackPointer("move", event);
          }
        }}
        onPointerUp={(event) => {
          client.trackPointer("up", event);
        }}
        onPointerCancel={(event) => {
          client.trackPointer("cancel", event);
        }}
      />
      <PushControls client={client} disabled={!room.holding} />

      <div className={styles.toolbar}>
        <Disclosure summary="メニュー" defaultOpen panelClassName={styles.panel}>
          <RoomInvite roomId={roomId} roomUrl={roomUrl} deviceCount={room.devices.length} />
          <MotionSettings
            client={client}
            settings={room.settings}
            permission={room.motionPermission}
          />
          <CalibrationForm
            client={client}
            mmPerPx={room.settings.mmPerPx}
            viewportWidthPx={room.viewportWidthPx}
          />
          <LayoutEditor client={client} devices={room.devices} message={room.layoutMessage} />
          {room.wakeLock === "unsupported" && (
            <Hint>
              このブラウザは画面の消灯を止められません。端末の自動ロックの設定を長くしてください。
            </Hint>
          )}
        </Disclosure>
        <Button
          disabled={room.status !== "open"}
          onClick={() => {
            client.spawnBall();
          }}
        >
          この端末にボールを出す
        </Button>
      </div>

      <LiveStatus className={styles.status}>
        {STATUS_TEXT[room.status]}
        {room.status === "open" && ` (${room.devices.length} 台)`}
        {room.holding && "・ボールはこの端末にあります"}
      </LiveStatus>
    </main>
  );
};
