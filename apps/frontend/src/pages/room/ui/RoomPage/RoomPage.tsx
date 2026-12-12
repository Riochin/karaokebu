import { useId, useState } from "react";

import { CalibrationForm } from "#/features/calibration/index.ts";
import { LayoutEditor } from "#/features/layout-editor/index.ts";
import { MotionSettings, useMotionGravity } from "#/features/motion-control/index.ts";
import { RoomInvite } from "#/features/room-invite/index.ts";
import { useDeviceIdentity } from "#/pages/room/model/use-device-identity.ts";
import styles from "#/pages/room/ui/RoomPage/RoomPage.module.css";
import { roomSocketUrl } from "#/shared/api/index.ts";
import {
  useClientValue,
  useMediaQuery,
  usePrefersReducedMotion,
  useStoredState,
  useViewportSize,
  useWakeLock,
} from "#/shared/lib/browser/index.ts";
import { Button, Hint, LiveStatus, VisuallyHidden } from "#/shared/ui/index.ts";
import { BallCanvas, PushControls, useBallGame } from "#/widgets/ball-table/index.ts";

import type { ConnectionStatus } from "#/features/room-connection/index.ts";

type Props = {
  roomId: string;
  roomUrl: string;
};

const COARSE_POINTER_MM_PER_PX = 0.165;
const DESKTOP_MM_PER_PX = 25.4 / 96;

const parsePositiveNumber = (raw: unknown) =>
  typeof raw === "number" && Number.isFinite(raw) && raw > 0 ? raw : undefined;

const parseBoolean = (raw: unknown) => (typeof raw === "boolean" ? raw : undefined);

const STATUS_TEXT: Record<ConnectionStatus, string> = {
  connecting: "接続しています…",
  open: "接続しました",
  reconnecting: "接続が切れました。再接続しています…",
  replaced: "同じ端末が別のタブで接続したため、このタブは切断しました",
};

export const RoomPage = ({ roomId, roomUrl }: Props) => {
  const panelId = useId();
  const [panelOpen, setPanelOpen] = useState(true);
  const identity = useDeviceIdentity();
  const viewport = useViewportSize();
  const reducedMotion = usePrefersReducedMotion();
  const coarsePointer = useMediaQuery("(pointer: coarse)");
  const [storedMmPerPx, setStoredMmPerPx] = useStoredState<number | null>(
    "karaokebu:mm-per-px",
    null,
    parsePositiveNumber,
  );
  const [motionEnabled, setMotionEnabled] = useStoredState(
    "karaokebu:motion-enabled",
    true,
    parseBoolean,
  );
  const [invertMotion, setInvertMotion] = useStoredState(
    "karaokebu:motion-invert",
    false,
    parseBoolean,
  );

  const socketUrl = useClientValue(() => roomSocketUrl(window.location.origin, roomId), null);

  const mmPerPx = storedMmPerPx ?? (coarsePointer ? COARSE_POINTER_MM_PER_PX : DESKTOP_MM_PER_PX);
  const widthPx = viewport?.width ?? 0;
  const heightPx = viewport?.height ?? 0;

  const game = useBallGame({
    deviceId: identity?.id ?? null,
    heightMm: Math.max(heightPx * mmPerPx, 1),
    label: identity?.label ?? "端末",
    mmPerPx,
    reducedMotion,
    url: viewport ? socketUrl : null,
    widthMm: Math.max(widthPx * mmPerPx, 1),
  });

  const motion = useMotionGravity({
    enabled: motionEnabled,
    invert: invertMotion,
    onGravity: game.setGravity,
  });

  const wakeLock = useWakeLock(game.status === "open");
  const { flick: handleFlick, setLayout: handleLayoutCommit, spawnBall: handleSpawnBall } = game;
  const { requestPermission: handleRequestPermission } = motion;

  return (
    <main className={styles.root}>
      <VisuallyHidden as="h1">ボールを転がす部屋 {roomId}</VisuallyHidden>
      <VisuallyHidden as="p">
        端末を傾けるか、画面を指ではじくとボールが転がります。画面右下の矢印ボタンでも押せます。画面の端の緑の線の部分を通ると、隣の端末へボールが移ります。
      </VisuallyHidden>
      <BallCanvas attachCanvas={game.attachCanvas} onFlick={handleFlick} mmPerPx={mmPerPx} />
      <PushControls disabled={!game.holding} onPush={handleFlick} />

      <div className={styles.toolbar}>
        <Button
          aria-expanded={panelOpen}
          aria-controls={panelId}
          onClick={() => {
            setPanelOpen(!panelOpen);
          }}
        >
          {panelOpen ? "メニューを閉じる" : "メニュー"}
        </Button>
        <Button onClick={handleSpawnBall} disabled={game.status !== "open"}>
          この端末にボールを出す
        </Button>
      </div>

      <LiveStatus className={styles.status}>
        {STATUS_TEXT[game.status]}
        {game.status === "open" && ` (${game.devices.length} 台)`}
        {game.holding && "・ボールはこの端末にあります"}
      </LiveStatus>

      <div id={panelId} className={styles.panel} hidden={!panelOpen}>
        <RoomInvite roomId={roomId} roomUrl={roomUrl} deviceCount={game.devices.length} />
        <MotionSettings
          enabled={motionEnabled}
          invert={invertMotion}
          permission={motion.permission}
          onEnabledChange={setMotionEnabled}
          onInvertChange={setInvertMotion}
          onRequestPermission={handleRequestPermission}
        />
        <CalibrationForm
          mmPerPx={mmPerPx}
          viewportWidthPx={widthPx || 1}
          onChange={setStoredMmPerPx}
        />
        <LayoutEditor
          devices={game.devices}
          selfId={identity?.id ?? null}
          onCommit={handleLayoutCommit}
        />
        {wakeLock === "unsupported" && (
          <Hint>
            このブラウザは画面の消灯を止められません。端末の自動ロックの設定を長くしてください。
          </Hint>
        )}
      </div>
    </main>
  );
};
