import { useSyncExternalStore } from "react";

import { CalibrationForm } from "#/pages/room/ui/CalibrationForm/index.ts";
import { LayoutEditor } from "#/pages/room/ui/LayoutEditor/index.ts";
import { MotionSettings } from "#/pages/room/ui/MotionSettings/index.ts";
import { PushControls } from "#/pages/room/ui/PushControls/index.ts";
import { RoomInvite } from "#/pages/room/ui/RoomInvite/index.ts";
import styles from "#/pages/room/ui/RoomPage/RoomPage.module.css";
import { Button, Disclosure, Hint, LiveStatus, VisuallyHidden } from "#/shared/ui/index.ts";

import type { RoomClient } from "#/pages/room/model/room-client.ts";

type RoomPageProps = {
  roomId: string;
  roomUrl: string;
  client: RoomClient;
};

export const RoomPage = ({ roomId, roomUrl, client }: RoomPageProps) => {
  const room = useSyncExternalStore(client.subscribe, client.getSnapshot);

  return (
    <main className={styles.root}>
      <VisuallyHidden as="h1">Ball room {roomId}</VisuallyHidden>
      <VisuallyHidden as="p">
        Tilt the device or flick the screen to roll the ball. You can also push it with the arrow
        buttons at the bottom right. When the ball passes through a green line at the edge of the
        screen, it moves to the neighboring device.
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
        <Disclosure summary="Menu" defaultOpen panelClassName={styles.panel}>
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
              This browser cannot keep the screen awake. Set a longer auto-lock time on the device.
            </Hint>
          )}
        </Disclosure>
        <Button
          disabled={room.status !== "open"}
          onClick={() => {
            client.spawnBall();
          }}
        >
          Drop a ball on this device
        </Button>
      </div>

      <LiveStatus className={styles.status}>
        {
          {
            connecting: "Connecting…",
            open: "Connected",
            reconnecting: "Connection lost. Reconnecting…",
            rejected:
              "Could not join the room (it is full, or this device's ID is in use by another connection)",
            replaced:
              "This tab was disconnected because the same device connected from another tab",
          }[room.status]
        }
        {room.status === "open" && ` (${room.devices.length} devices)`}
        {room.holding && " · The ball is on this device"}
      </LiveStatus>
    </main>
  );
};
