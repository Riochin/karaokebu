import { useSyncExternalStore } from "react";

import { CARD_LONG_SIDE_MM } from "#/pages/puzzle/model/device-catalog.ts";
import { CardCalibration } from "#/pages/puzzle/ui/CardCalibration/index.ts";
import styles from "#/pages/puzzle/ui/PuzzleTilePage/PuzzleTilePage.module.css";
import { Button, Disclosure, LiveStatus, VisuallyHidden } from "#/shared/ui/index.ts";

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
      <VisuallyHidden as="h1">敷き詰めパズル {roomId}</VisuallyHidden>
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
          <p className={styles.label}>{tile.device.label}</p>
          {
            {
              off: (
                <div className={styles.fullscreen}>
                  <p>
                    画面の端から指を動かすと、戻る操作や通知が出てしまいます。開始前に全画面にしてください。
                  </p>
                  <Button
                    onClick={() => {
                      client.enterFullscreen();
                    }}
                  >
                    全画面にする
                  </Button>
                </div>
              ),
              on: <p>全画面になっています。このまま開始を待ってください。</p>,
              standalone: (
                <p>
                  全画面になっています。開始後、画面の上端に赤い ✕
                  のエリアが出ます。通知センターが反応してしまうので、そこには触れないでください。
                </p>
              ),
              unsupported:
                tile.detection.platform === "iPhone" ? (
                  <div className={styles.fullscreen}>
                    <p>
                      iPhone
                      のブラウザは全画面にできません。共有メニューの「ホーム画面に追加」で追加し、ホーム画面のアイコンから開き直すと全画面で表示できます。開き直したら、このタブは閉じてください。
                    </p>
                    <p>開始後、画面の端に出る赤い ✕ のエリアには触れないでください。</p>
                  </div>
                ) : (
                  <p>
                    このブラウザは全画面にできません。開始後、画面の端に出る赤い ✕
                    のエリアには触れないでください。
                  </p>
                ),
            }[tile.fullscreen]
          }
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
            {tile.device.spec.viewHeightMm.toFixed(1)} mm ・ 本体{" "}
            {tile.device.spec.bodyWidthMm.toFixed(1)} × {tile.device.spec.bodyHeightMm.toFixed(1)}{" "}
            mm
          </p>
          {candidates.length > 1 && <p>候補: {candidates.join(" / ")}</p>}
          <p>管理者が開始するまで待ってください。開始したら、端末を並べ替えて 1 枚の絵にします。</p>
          <p>
            隣の端末との境目をはさんで 2 本の指を置き、ピンチアウトするように外側へ広げると、その 2
            台がつながります。すべての端末がつながったら完成です。
          </p>
          <Disclosure
            summary="カードで大きさを合わせる"
            defaultOpen={size.sizeSource === "estimate"}
          >
            <CardCalibration
              initialWidthPx={CARD_LONG_SIDE_MM / size.mmPerPx}
              onConfirm={(widthPx) => {
                client.calibrateWithCard(widthPx);
              }}
            />
          </Disclosure>
        </div>
      )}

      {phase !== "lobby" && !inPuzzle && (
        <p className={styles.lobby}>ゲームが始まっています。次のゲームまで待ってください。</p>
      )}

      <LiveStatus className={styles.status}>
        {
          {
            connecting: "接続しています…",
            open: "",
            reconnecting: "接続が切れました。再接続しています…",
            rejected: "部屋に入れませんでした (満員か、ゲームが始まっています)",
            replaced: "同じ端末が別のタブで接続したため、このタブは切断しました",
          }[tile.status]
        }
        {tile.imageStatus === "error" && "画像を読み込めませんでした"}
        {phase === "playing" &&
          judgement &&
          ownResult &&
          {
            alone:
              "もう 1 台の指を受け取れませんでした。2 台同時に、境目から外側へ指を広げてください",
            apart: "その 2 台は隣どうしではないみたい。並べ方を見直してください",
            flipped: "向きが違う端末があります。並べ方を見直してください",
            linked: `つながりました。あと ${judgement.remaining} か所です`,
          }[ownResult.outcome]}
        {phase === "solved" && "正解！"}
      </LiveStatus>
    </main>
  );
};
