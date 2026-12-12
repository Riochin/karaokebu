import { useSyncExternalStore } from "react";

import { Link } from "react-router";

import { drawVideoPuzzle } from "#/pages/proto-video-puzzle/lib/draw-puzzle.ts";
import { JUDGE_TOLERANCE, summarizeJudgement } from "#/pages/proto-video-puzzle/model/judge.ts";
import {
  PUZZLE_PRESETS,
  VIDEO_SCENES,
  type VideoSceneId,
} from "#/pages/proto-video-puzzle/model/puzzle.ts";
import { HostPreview } from "#/pages/proto-video-puzzle/ui/HostPreview/index.ts";
import styles from "#/pages/proto-video-puzzle/ui/ProtoVideoPuzzlePage/ProtoVideoPuzzlePage.module.css";
import { TileWall } from "#/shared/ui/TileWall/index.ts";

import type { VideoPuzzleStore } from "#/pages/proto-video-puzzle/model/puzzle-store.ts";

export type ProtoVideoPuzzlePageProps = {
  store: VideoPuzzleStore;
};

export const ProtoVideoPuzzlePage = ({ store }: ProtoVideoPuzzlePageProps) => {
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);

  return (
    <main className={styles.root}>
      <h1 className={styles.title}>動く映像パズル (GPU 切り出し配信 + 一筆書き判定)</h1>
      <p className={styles.lead}>
        ホスト端末 (PC / スマホ) が撮影したリアルタイム映像を GPU VM
        が端末ごとの実寸に合わせて切り出し、バラバラに配信する。
        みんなでスマホを並び替えて映像を繋げたら、全端末のふちを一筆書きでなぞって回答する。
      </p>

      <div className={styles.controls}>
        <label className={styles.field}>
          映像ソース
          <select
            value={snapshot.sceneId}
            onChange={(event) => {
              const selected = VIDEO_SCENES.find((scene) => scene.id === event.target.value);
              if (selected) {
                store.chooseScene(selected.id satisfies VideoSceneId);
              }
            }}
          >
            {VIDEO_SCENES.map((scene) => (
              <option key={scene.id} value={scene.id}>
                {scene.label}
              </option>
            ))}
          </select>
        </label>

        <label className={styles.field}>
          端末構成
          <select
            value={snapshot.presetId}
            onChange={(event) => {
              store.choosePreset(event.target.value);
            }}
          >
            {PUZZLE_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          onClick={() => {
            store.addDevice("phone");
          }}
        >
          スマホを足す
        </button>
        <button
          type="button"
          onClick={() => {
            store.addDevice("tablet");
          }}
        >
          タブレットを足す
        </button>
        <button
          disabled={snapshot.targets.length <= 2}
          type="button"
          onClick={() => {
            store.removeLastDevice();
          }}
        >
          1 台減らす
        </button>
      </div>

      <div className={styles.controls}>
        <label className={styles.field}>
          <input
            checked={snapshot.allowRotation}
            type="checkbox"
            onChange={(event) => {
              store.setAllowRotation(event.target.checked);
            }}
          />
          90° 回転ピースを混ぜる (難)
        </label>

        <button
          type="button"
          onClick={() => {
            store.reshuffle();
          }}
        >
          バラバラにする
        </button>

        {snapshot.phase === "arranging" ? (
          <button
            className={styles.primaryButton}
            type="button"
            onClick={() => {
              store.beginTracing();
            }}
          >
            一筆書きで回答する
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              store.returnToArranging();
            }}
          >
            並び替えに戻る
          </button>
        )}

        {snapshot.phase === "tracing" && (
          <button
            disabled={snapshot.segments.length === 0}
            type="button"
            onClick={() => {
              store.judgeNow();
            }}
          >
            今すぐ判定する
          </button>
        )}

        {snapshot.phase === "judged" && (
          <button
            className={styles.primaryButton}
            type="button"
            onClick={() => {
              store.beginTracing();
            }}
          >
            もう一度なぞる
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            store.snapToTargetLayout();
          }}
        >
          正解配置に揃える (確認用)
        </button>
      </div>

      {snapshot.cameraStatus === "error" && (
        <p className={styles.errorBanner} role="alert">
          {snapshot.cameraError}
        </p>
      )}

      {snapshot.phase === "arranging" && (
        <p className={styles.statusArranging} aria-live="polite">
          ステップ 1 / 2 — 並び替え中 ({snapshot.devices.length} 台):
          動く映像が繋がるようにスマホをドラッグで移動 (ダブルクリックで 90° 回転)。揃ったら
          「一筆書きで回答する」を押してください
        </p>
      )}

      {snapshot.phase === "tracing" && (
        <p className={styles.statusTracing} aria-live="polite">
          ステップ 2 / 2 — 一筆書き回答中: 最初の端末から最後の端末まで指 (マウス)
          を離さず境目を跨いでなぞってください (通過済み:{" "}
          {new Set(snapshot.segments.map((segment) => segment.deviceId)).size} /{" "}
          {snapshot.targets.length} 台・離すと自動判定)
        </p>
      )}

      {snapshot.phase === "judged" && snapshot.judgement && (
        <section
          aria-live="polite"
          className={snapshot.judgement.passed ? styles.statusSuccess : styles.statusFail}
        >
          <p className={styles.resultHeadline}>
            {summarizeJudgement(snapshot.judgement, snapshot.targets.length)}
          </p>
          {snapshot.judgement.crossings.length > 0 && (
            <ul className={styles.crossingList}>
              {snapshot.judgement.crossings.map((item) => (
                <li
                  key={`${item.crossing.fromDeviceId}-${item.crossing.toDeviceId}-${item.crossing.crossedAt}`}
                  className={styles.crossingItem}
                >
                  {item.ok ? "○" : "×"} {item.crossing.fromDeviceId} ({item.crossing.fromEdge}) →{" "}
                  {item.crossing.toDeviceId} ({item.crossing.toEdge}):{" "}
                  {
                    {
                      "not-adjacent": "この辺同士は隣接していない",
                      "offset-mismatch": `位置ズレ 約 ${Math.round(item.offsetErrorMm)} mm (許容 ±${JUDGE_TOLERANCE.positionToleranceMm} mm)`,
                      ok: `一致 (ズレ 約 ${Math.round(item.offsetErrorMm)} mm)`,
                      "wrong-edge": "向き (回転) が不一致",
                    }[item.reason]
                  }
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <TileWall
        arranging={snapshot.phase === "arranging"}
        devices={snapshot.devices}
        draw={(ctx, frame) => {
          drawVideoPuzzle(ctx, frame, {
            activeSegment: store.getActiveSegment(),
            cameraVideo: store.getCameraVideo(),
            snapshot,
          });
        }}
        onDevicesChange={(nextDevices) => {
          store.setDevices(nextDevices);
        }}
        onPointer={(event) => {
          store.onPointer(event);
        }}
      />

      <details className={styles.details}>
        <summary>ホスト撮影映像と GPU VM の切り出し領域 (答えのヒント) を見る</summary>
        <HostPreview store={store} />
      </details>

      <Link to="/proto">プロトタイプ一覧へ</Link>
    </main>
  );
};
