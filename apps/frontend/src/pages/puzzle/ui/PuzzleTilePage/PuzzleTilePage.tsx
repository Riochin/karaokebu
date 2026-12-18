import { useSyncExternalStore } from "react";

import { CARD_LONG_SIDE_MM } from "#/pages/puzzle/model/device-catalog.ts";
import { CardCalibration } from "#/pages/puzzle/ui/CardCalibration/index.ts";
import styles from "#/pages/puzzle/ui/PuzzleTilePage/PuzzleTilePage.module.css";
import { APP_NAME } from "#/shared/config/index.ts";
import { Button, Disclosure, LiveStatus, Section, VisuallyHidden } from "#/shared/ui/index.ts";

import type { TileClient } from "#/pages/puzzle/model/tile-client.ts";

type PuzzleTilePageProps = {
  roomId: string;
  client: TileClient;
};

export const PuzzleTilePage = ({ roomId, client }: PuzzleTilePageProps) => {
  const tile = useSyncExternalStore(client.subscribe, client.getSnapshot);
  const phase = tile.state?.phase ?? "lobby";
  const inPuzzle = tile.state?.puzzle?.placements.some((p) => p.id === client.deviceId) ?? false;
  const { size, candidates } = tile.detection;
  const judgement = tile.state?.judgement;
  const ownResult = judgement?.results.findLast((r) =>
    r.strokes.some((stroke) => stroke.deviceId === client.deviceId),
  );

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
          aria-label="この端末に割り当てられた画像の一部"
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
        <Button
          className={styles.fullscreenOverlay}
          onClick={() => {
            client.enterFullscreen();
          }}
        >
          全画面に戻す
        </Button>
      )}

      {phase === "lobby" && (
        <div className={styles.lobby}>
          <p className={styles.brand}>{APP_NAME}</p>
          <div className={styles.joined}>
            <span
              className={tile.status === "open" ? styles.badgeDone : styles.badge}
              aria-hidden="true"
            >
              {tile.status === "open" ? (
                <svg
                  width="36"
                  height="36"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              ) : (
                "…"
              )}
            </span>
            <LiveStatus className={styles.joinedTitle}>
              {
                {
                  connecting: "部屋に入っています…",
                  open: "部屋に入りました",
                  reconnecting: "つなぎ直しています…",
                  rejected: "部屋に入れませんでした",
                  replaced: "このタブは切断しました",
                }[tile.status]
              }
            </LiveStatus>
            <p className={styles.device}>この端末: {tile.device.label}</p>
          </div>

          <Section title="1. 全画面にする" surface="card">
            {
              {
                off: (
                  <>
                    <p>ブラウザのバーが絵を隠してしまうので、はじまる前に全画面にしてください。</p>
                    <Button
                      variant="primary"
                      onClick={() => {
                        client.enterFullscreen();
                      }}
                    >
                      全画面にする
                    </Button>
                  </>
                ),
                on: <p>全画面になっています。</p>,
                standalone: <p>全画面になっています。</p>,
                unsupported:
                  tile.detection.platform === "iPhone" ? (
                    <p>
                      iPhoneのブラウザは全画面にできません。共有メニューの「ホーム画面に追加」で追加し、ホーム画面のアイコンから開き直すと全画面で表示できます。開き直したら、このタブは閉じてください。
                    </p>
                  ) : (
                    <p>このブラウザは全画面にできません。このまま次へ進んでください。</p>
                  ),
              }[tile.fullscreen]
            }
          </Section>

          <Section title="2. 画面の大きさを確かめる" surface="card">
            <p>
              {
                {
                  card: "カードで合わせた大きさを使います。",
                  catalog: "機種表から画面の大きさを決めました。",
                  estimate:
                    "機種を特定できませんでした。下のカード合わせで画面の大きさを決めてください。",
                }[size.sizeSource]
              }
            </p>
            <p className={styles.size}>
              画面 {tile.device.spec.viewWidthMm.toFixed(1)} ×{" "}
              {tile.device.spec.viewHeightMm.toFixed(1)} mm、本体{" "}
              {tile.device.spec.bodyWidthMm.toFixed(1)} × {tile.device.spec.bodyHeightMm.toFixed(1)}{" "}
              mm
            </p>
            {candidates.length > 1 && <p>候補: {candidates.join(" / ")}</p>}
            <Disclosure
              summary="カードで大きさを合わせる"
              defaultOpen={size.sizeSource === "estimate"}
              panelClassName={styles.calibration}
            >
              <CardCalibration
                initialWidthPx={CARD_LONG_SIDE_MM / size.mmPerPx}
                onConfirm={(widthPx) => {
                  client.calibrateWithCard(widthPx);
                }}
              />
            </Disclosure>
          </Section>

          <Section title="3. はじまるのを待つ" surface="card">
            <p>はじまったら、スマホを並べ替えて1枚の絵にします。</p>
            <div className={styles.pinch} aria-hidden="true">
              <span className={styles.handsetEnd}>→</span>
              <span className={styles.handset}>←</span>
            </div>
            <p>
              隣り合う2台の画面の内側に1本ずつ指を置き、つまむように境目へ向かって寄せると、その2台がつながります。すべてのスマホがつながったら完成です。
            </p>
          </Section>
        </div>
      )}

      {phase !== "lobby" && !inPuzzle && (
        <div className={styles.lobby}>
          <Section title="いまは遊んでいる途中です" surface="card">
            <p>次の回がはじまるまで、このままお待ちください。</p>
          </Section>
        </div>
      )}

      <LiveStatus
        className={
          phase === "solved" || (phase === "playing" && ownResult?.outcome === "linked")
            ? styles.statusSuccess
            : styles.status
        }
      >
        {(phase === "solved" || (phase === "playing" && ownResult?.outcome === "linked")) && (
          <svg
            className={styles.statusIcon}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        )}
        {
          {
            connecting: "",
            open: "",
            reconnecting: phase === "lobby" ? "" : "接続が切れました。つなぎ直しています…",
            rejected: "満員か、すでにはじまっているため、部屋に入れませんでした",
            replaced: "同じ端末が別のタブで接続したため、このタブは切断しました",
          }[tile.status]
        }
        {tile.imageStatus === "error" && "画像を読み込めませんでした"}
        {phase === "playing" &&
          judgement &&
          ownResult &&
          {
            alone:
              "もう1台の指を受け取れませんでした。2台同時に、画面の内側から境目へ指を寄せてください",
            apart: "その2台は隣どうしではないみたい。並べ方を見直してください",
            flipped: "向きが違うスマホがあります。並べ方を見直してください",
            linked: `つながりました。あと${judgement.remaining}か所です`,
          }[ownResult.outcome]}
        {phase === "solved" && "完成！"}
      </LiveStatus>
    </main>
  );
};
