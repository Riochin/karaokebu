import { useSyncExternalStore } from "react";

import { PUZZLE_LIMITS } from "tiling-puzzle";

import { CARD_LONG_SIDE_MM, modelNamesOf } from "#/pages/puzzle/model/device-catalog.ts";
import { CardCalibration } from "#/pages/puzzle/ui/CardCalibration/index.ts";
import styles from "#/pages/puzzle/ui/PuzzleTilePage/PuzzleTilePage.module.css";
import { APP_NAME } from "#/shared/config/index.ts";
import { Button, ClayBadge, LiveStatus, VisuallyHidden } from "#/shared/ui/index.ts";

import type { TileClient } from "#/pages/puzzle/model/tile-client.ts";

type PuzzleTilePageProps = {
  roomId: string;
  client: TileClient;
};

export const PuzzleTilePage = ({ roomId, client }: PuzzleTilePageProps) => {
  const tile = useSyncExternalStore(client.subscribe, client.getSnapshot);
  const phase = tile.state?.phase ?? "lobby";
  const inPuzzle = tile.state?.puzzle?.placements.some((p) => p.id === client.deviceId) ?? false;
  const judgement = tile.state?.judgement;
  const ownResult = judgement?.results.findLast((r) =>
    r.strokes.some((stroke) => stroke.deviceId === client.deviceId),
  );
  const linked =
    tile.state?.links.some((l) => l.a === client.deviceId || l.b === client.deviceId) ?? false;
  const modelNames = modelNamesOf(tile.detection.size.label);
  const full = (tile.state?.puzzle?.placements.length ?? 0) >= PUZZLE_LIMITS.maxTiles;
  const step =
    tile.status === "open"
      ? tile.fullscreen === "off"
        ? "fullscreen"
        : tile.detection.size.sizeSource === "estimate"
          ? "calibrate"
          : "ready"
      : "connecting";

  return (
    <main
      className={
        tile.fullscreen === "standalone" ? `${styles.root} ${styles.standalone}` : styles.root
      }
    >
      <VisuallyHidden as="h1">
        {APP_NAME} 部屋 {roomId}
      </VisuallyHidden>
      {phase !== "lobby" && inPuzzle && (
        <canvas
          ref={client.attachCanvas}
          className={styles.canvas}
          aria-label="この端末に割り当てられた絵の一部"
          onPointerDown={(event) => {
            client.trackPointer("down", event.clientX, event.clientY);
          }}
          onPointerMove={(event) => {
            client.trackPointer("move", event.clientX, event.clientY);
          }}
          onPointerUp={(event) => {
            client.trackPointer("up", event.clientX, event.clientY);
          }}
          onPointerCancel={(event) => {
            client.trackPointer("cancel", event.clientX, event.clientY);
          }}
          onPointerLeave={(event) => {
            client.trackPointer("up", event.clientX, event.clientY);
          }}
        />
      )}

      {phase !== "lobby" && inPuzzle && tile.fullscreen === "off" && (
        <button
          type="button"
          className={styles.fullscreenButton}
          aria-label="全画面にする"
          onClick={() => {
            client.enterFullscreen();
          }}
        >
          <ClayBadge tone="primary" icon="expand" size="small" />
        </button>
      )}

      {(phase === "lobby" || !inPuzzle) && (
        <div className={styles.panel}>
          <ClayBadge
            tone={
              step === "ready"
                ? phase === "lobby"
                  ? "success"
                  : "waiting"
                : step === "connecting"
                  ? "waiting"
                  : "primary"
            }
            icon={
              step === "ready"
                ? phase === "lobby"
                  ? "check"
                  : "dots"
                : step === "connecting"
                  ? "dots"
                  : "expand"
            }
          />
          <LiveStatus className={styles.title}>
            {
              {
                calibrate: "画面の大きさを合わせてください",
                connecting: {
                  connecting: "部屋に入っています…",
                  open: "",
                  reconnecting: "つなぎ直しています…",
                  rejected: "部屋に入れませんでした",
                  replaced: "別のタブで開いています",
                }[tile.status],
                fullscreen: "全画面にしてください",
                ready:
                  phase === "lobby"
                    ? "準備できました"
                    : full
                      ? "いまは満員です"
                      : "部屋に入っています…",
              }[step]
            }
          </LiveStatus>
          <div className={styles.action}>
            {tile.status === "rejected" && <p>満員か、この部屋から外されました。</p>}
            {step === "fullscreen" && (
              <Button
                variant="primary"
                onClick={() => {
                  client.enterFullscreen();
                }}
              >
                全画面にする
              </Button>
            )}
            {step === "calibrate" && (
              <CardCalibration
                initialWidthPx={CARD_LONG_SIDE_MM / tile.detection.size.mmPerPx}
                onConfirm={(widthPx) => {
                  client.calibrateWithCard(widthPx);
                }}
              />
            )}
            {step === "ready" && phase === "lobby" && <p>はじまるまでお待ちください。</p>}
            {step === "ready" && phase !== "lobby" && full && <p>次の回までお待ちください。</p>}
            {step === "ready" && phase === "lobby" && modelNames.length > 1 && (
              <label className={styles.model}>
                機種
                <select
                  className={styles.modelSelect}
                  value={modelNames.includes(tile.device.label) ? tile.device.label : ""}
                  onChange={(event) => {
                    client.chooseModel(event.target.value);
                  }}
                >
                  <option value="">選ばない</option>
                  {modelNames.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {step === "ready" &&
              phase === "lobby" &&
              tile.fullscreen === "unsupported" &&
              tile.detection.platform === "iPhone" && (
                <p className={styles.note}>
                  共有メニューの「ホーム画面に追加」から開き直すと、全画面で遊べます。
                </p>
              )}
          </div>
        </div>
      )}

      {phase === "playing" && inPuzzle && judgement && ownResult && (
        <div key={judgement.at} className={styles.result}>
          <ClayBadge
            tone={ownResult.outcome === "linked" ? "success" : "danger"}
            icon={ownResult.outcome === "linked" ? "check" : "cross"}
            size="large"
          />
        </div>
      )}

      {phase === "solved" && inPuzzle && (
        <div className={styles.cleared}>
          <ClayBadge tone="success" icon="check" size="large" />
          <p className={styles.clearedText}>完成！</p>
        </div>
      )}

      {phase !== "lobby" &&
        inPuzzle &&
        (tile.status !== "open" ||
          tile.imageStatus === "error" ||
          (phase === "playing" && !linked)) && (
          <p className={styles.notice}>
            {tile.status === "open" ? (
              tile.imageStatus === "error" ? (
                "絵を読み込めませんでした"
              ) : (
                <>
                  <ClayBadge tone="primary" icon="pinch" size="small" />
                  となりのスマホと同時に、境目へ指を寄せる
                </>
              )
            ) : (
              {
                connecting: "つなぎ直しています…",
                reconnecting: "つなぎ直しています…",
                rejected: "部屋に入れませんでした",
                replaced: "別のタブで開いています",
              }[tile.status]
            )}
          </p>
        )}

      <LiveStatus className={styles.announcer}>
        <VisuallyHidden>
          {phase === "playing" &&
            judgement &&
            ownResult &&
            {
              alone: "もう1台の指を受け取れませんでした",
              apart: "その2台は隣どうしではありません",
              flipped: "向きが違うスマホがあります",
              linked: `つながりました。あと${judgement.remaining}か所です`,
            }[ownResult.outcome]}
          {phase === "solved" && "完成しました"}
        </VisuallyHidden>
      </LiveStatus>
    </main>
  );
};
