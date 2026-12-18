import { useActionState, useSyncExternalStore } from "react";

import { PUZZLE_LIMITS } from "tiling-puzzle";

import { imageUrl, SAMPLE_IMAGES } from "#/pages/puzzle/model/images.ts";
import { LayoutPreview } from "#/pages/puzzle/ui/LayoutPreview/index.ts";
import styles from "#/pages/puzzle/ui/PuzzleAdminPage/PuzzleAdminPage.module.css";
import { APP_NAME } from "#/shared/config/index.ts";
import { Button, Disclosure, LiveStatus, QrCode, Section } from "#/shared/ui/index.ts";

import type { AdminClient } from "#/pages/puzzle/model/admin-client.ts";

type PuzzleAdminPageProps = {
  roomId: string;
  joinUrl: string;
  client: AdminClient;
};

export const PuzzleAdminPage = ({ roomId, joinUrl, client }: PuzzleAdminPageProps) => {
  const admin = useSyncExternalStore(client.subscribe, client.getSnapshot);
  const [uploadMessage, uploadAction, uploading] = useActionState(
    async (_previous: string, form: FormData) => {
      const message = await client.upload(form);
      return message;
    },
    "",
  );
  const [startMessage, startAction] = useActionState(
    (_previous: string, form: FormData) => client.start(form),
    "",
  );
  const { state } = admin;
  const phase = state?.phase ?? "lobby";
  const connected = state?.tiles.filter((t) => t.connected) ?? [];
  const canStart =
    admin.status === "open" &&
    connected.length >= PUZZLE_LIMITS.minTiles &&
    connected.length <= PUZZLE_LIMITS.maxTiles;
  const judgement = state?.judgement;

  return (
    <main className={styles.root}>
      <header className={styles.header}>
        <p className={styles.brand}>{APP_NAME}</p>
        <h1 className={styles.title}>部屋 {roomId}</h1>
        <LiveStatus className={admin.status === "open" ? styles.connectionOpen : styles.connection}>
          {
            {
              connecting: "接続しています…",
              open: "接続しました",
              reconnecting: "接続が切れました。再接続しています…",
              rejected: "この部屋はほかの人がひらいています",
              replaced: "別のタブで接続し直しました",
            }[admin.status]
          }
        </LiveStatus>
      </header>

      <div className={styles.columns}>
        <Section title="1. スマホを集める" surface="card">
          <p>
            {PUZZLE_LIMITS.minTiles}〜{PUZZLE_LIMITS.maxTiles}
            台のスマホでQRコードを読み取ってください。この画面をひらいている端末は並べません。
          </p>
          <div className={styles.qr}>
            <QrCode value={joinUrl} label={`参加用のURLのQRコード: ${joinUrl}`} />
          </div>
          <p className={styles.url}>{joinUrl}</p>
          <h3 className={styles.count}>
            <span className={styles.countNumber}>{connected.length}</span>台が参加中
          </h3>
          <ul className={styles.devices}>
            {state?.tiles.map((t) => (
              <li key={t.id} className={t.connected ? styles.device : styles.deviceOffline}>
                <span className={styles.deviceLabel}>
                  {t.label}
                  {!t.connected && "、切断中"}
                </span>
                <span className={styles.deviceMeta}>
                  本体 {t.spec.bodyWidthMm.toFixed(1)} × {t.spec.bodyHeightMm.toFixed(1)} mm、
                  {
                    { card: "カードで合わせた", catalog: "機種表から決めた", estimate: "推定した" }[
                      t.sizeSource
                    ]
                  }
                  大きさ
                </span>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="2. 絵を選んではじめる" surface="card">
          <form action={startAction} className={styles.form}>
            <fieldset className={styles.choices}>
              <legend className={styles.legend}>映す絵</legend>
              {SAMPLE_IMAGES.map((sample, i) => (
                <label key={sample.id} className={styles.choice}>
                  <img src={sample.url} alt="" className={styles.thumb} />
                  <span className={styles.choiceLabel}>
                    <input type="radio" name="image" value={sample.id} defaultChecked={i === 0} />
                    {sample.label}
                  </span>
                </label>
              ))}
              {admin.uploadVersion !== null && (
                <label className={styles.choice}>
                  <img
                    src={imageUrl(roomId, { kind: "upload", version: admin.uploadVersion })}
                    alt=""
                    className={styles.thumb}
                  />
                  <span className={styles.choiceLabel}>
                    <input type="radio" name="image" value="upload" />
                    アップロードした画像
                  </span>
                </label>
              )}
            </fieldset>
            <Button type="submit" variant="primary" disabled={!canStart}>
              {phase === "lobby" ? "はじめる" : "新しい配置でやり直す"}
            </Button>
            {!canStart && (
              <p className={styles.note}>
                はじめるには、{PUZZLE_LIMITS.minTiles}〜{PUZZLE_LIMITS.maxTiles}
                台のスマホが参加している必要があります。
              </p>
            )}
            <LiveStatus>{startMessage}</LiveStatus>
          </form>
          <Disclosure summary="自分の画像を使う" panelClassName={styles.uploadPanel}>
            <form action={uploadAction} className={styles.form}>
              <label className={styles.field}>
                アップロードする画像
                <input type="file" name="file" accept="image/*" required />
              </label>
              <Button type="submit" disabled={uploading || admin.status !== "open"}>
                {uploading ? "アップロード中…" : "アップロード"}
              </Button>
              <LiveStatus>{uploadMessage}</LiveStatus>
            </form>
          </Disclosure>
          {phase !== "lobby" && (
            <Button
              onClick={() => {
                client.reset();
              }}
            >
              待機画面に戻す
            </Button>
          )}
        </Section>
      </div>

      {state?.puzzle && (
        <Section title={state.phase === "solved" ? "完成しました！" : "正解の配置"} surface="card">
          <LiveStatus className={state.phase === "solved" ? styles.solved : undefined}>
            {judgement
              ? `判定: ${judgement.remaining === 0 ? "完成" : `あと ${judgement.remaining} か所`}。直前の操作: ${judgement.results.map((r) => ({ alone: "相手の端末なし", apart: "隣どうしではない", flipped: "向きが違う", linked: "つながった" })[r.outcome]).join("、")}`
              : "参加者が端末を並べ、隣り合う2台の画面の内側から境目へ指を寄せてつまむと、2台ずつつながります"}
          </LiveStatus>
          <LayoutPreview
            placements={state.puzzle.placements}
            tiles={state.tiles}
            imageUrl={imageUrl(roomId, state.puzzle.image)}
          />
        </Section>
      )}
    </main>
  );
};
