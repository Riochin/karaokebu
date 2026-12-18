import { useActionState, useSyncExternalStore } from "react";

import { PUZZLE_LIMITS } from "tiling-puzzle";

import { imageUrl, SAMPLE_IMAGES } from "#/pages/puzzle/model/images.ts";
import { LayoutPreview } from "#/pages/puzzle/ui/LayoutPreview/index.ts";
import styles from "#/pages/puzzle/ui/PuzzleAdminPage/PuzzleAdminPage.module.css";
import { Button, LiveStatus, QrCode, Section } from "#/shared/ui/index.ts";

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
      <h1 className={styles.title}>敷き詰めパズル 管理画面</h1>
      <LiveStatus>
        {
          {
            connecting: "接続しています…",
            open: `部屋 ${roomId} に接続しました`,
            reconnecting: "接続が切れました。再接続しています…",
            rejected: "この部屋にはほかの管理者がいます",
            replaced: "別のタブで接続し直しました",
          }[admin.status]
        }
      </LiveStatus>

      <div className={styles.columns}>
        <Section title="表示用の端末を集める" align="start">
          <p>
            {PUZZLE_LIMITS.minTiles}〜{PUZZLE_LIMITS.maxTiles} 台の端末で QR
            コードを読み取ってください。この管理画面の端末は並べません。
          </p>
          <QrCode value={joinUrl} label={`参加用の URL の QR コード: ${joinUrl}`} />
          <p className={styles.url}>{joinUrl}</p>
          <table className={styles.table}>
            <caption className={styles.caption}>参加中の端末 ({connected.length} 台)</caption>
            <thead>
              <tr>
                <th scope="col">端末</th>
                <th scope="col">本体 (mm)</th>
                <th scope="col">大きさの決め方</th>
              </tr>
            </thead>
            <tbody>
              {state?.tiles.map((t) => (
                <tr key={t.id} className={t.connected ? undefined : styles.offline}>
                  <td>
                    {t.label}
                    {!t.connected && " (切断中)"}
                  </td>
                  <td>
                    {t.spec.bodyWidthMm.toFixed(1)} × {t.spec.bodyHeightMm.toFixed(1)}
                  </td>
                  <td>{{ card: "カード", catalog: "機種表", estimate: "推定" }[t.sizeSource]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>

        <Section title="画像を選んで始める" align="start">
          <form action={uploadAction} className={styles.form}>
            <label className={styles.field}>
              手元の画像をアップロード
              <input type="file" name="file" accept="image/*" required />
            </label>
            <Button type="submit" disabled={uploading || admin.status !== "open"}>
              {uploading ? "アップロード中…" : "アップロード"}
            </Button>
            <LiveStatus>{uploadMessage}</LiveStatus>
          </form>
          <form action={startAction} className={styles.form}>
            <fieldset className={styles.choices}>
              <legend>映す画像</legend>
              {SAMPLE_IMAGES.map((sample, i) => (
                <label key={sample.id} className={styles.choice}>
                  <input type="radio" name="image" value={sample.id} defaultChecked={i === 0} />
                  <img src={sample.url} alt="" className={styles.thumb} />
                  {sample.label}
                </label>
              ))}
              {admin.uploadVersion !== null && (
                <label className={styles.choice}>
                  <input type="radio" name="image" value="upload" />
                  <img
                    src={imageUrl(roomId, { kind: "upload", version: admin.uploadVersion })}
                    alt=""
                    className={styles.thumb}
                  />
                  アップロードした画像
                </label>
              )}
            </fieldset>
            <Button type="submit" disabled={!canStart}>
              {phase === "lobby" ? "開始する (配置を決める)" : "新しい配置でやり直す"}
            </Button>
            {!canStart && (
              <p className={styles.note}>
                開始するには {PUZZLE_LIMITS.minTiles}〜{PUZZLE_LIMITS.maxTiles}{" "}
                台の端末が接続している必要があります。
              </p>
            )}
            <LiveStatus>{startMessage}</LiveStatus>
          </form>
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
        <Section title={state.phase === "solved" ? "正解しました！" : "正解の配置"}>
          <LiveStatus className={state.phase === "solved" ? styles.solved : undefined}>
            {judgement
              ? `判定: ${judgement.remaining === 0 ? "正解" : `あと ${judgement.remaining} か所`} (直前の操作: ${judgement.results.map((r) => ({ alone: "相手の端末なし", apart: "隣どうしではない", flipped: "向きが違う", linked: "つながった" })[r.outcome]).join("、")})`
              : "参加者が端末を並べ、隣り合う 2 台の画面の内側から境目へ指を寄せてつまむと 2 台ずつつながります"}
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
