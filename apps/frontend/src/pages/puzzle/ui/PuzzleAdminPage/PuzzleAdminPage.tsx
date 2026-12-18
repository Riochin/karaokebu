import { useActionState, useSyncExternalStore } from "react";

import {
  EyeIcon,
  ImageIcon,
  QrCodeIcon,
  ShuffleIcon,
  UploadSimpleIcon,
} from "@phosphor-icons/react";
import { useSearchParams } from "react-router";
import { countGroups, PUZZLE_LIMITS } from "tiling-puzzle";

import { imageUrl, SAMPLE_IMAGES } from "#/pages/puzzle/model/images.ts";
import { DeviceList } from "#/pages/puzzle/ui/DeviceList/index.ts";
import { LayoutPreview } from "#/pages/puzzle/ui/LayoutPreview/index.ts";
import styles from "#/pages/puzzle/ui/PuzzleAdminPage/PuzzleAdminPage.module.css";
import { APP_NAME } from "#/shared/config/index.ts";
import {
  Button,
  Card,
  ClayBadge,
  Disclosure,
  LinkButton,
  LiveStatus,
  QrCode,
  VisuallyHidden,
} from "#/shared/ui/index.ts";

import type { AdminClient } from "#/pages/puzzle/model/admin-client.ts";

type PuzzleAdminPageProps = {
  roomId: string;
  joinUrl: string;
  client: AdminClient;
};

export const PuzzleAdminPage = ({ roomId, joinUrl, client }: PuzzleAdminPageProps) => {
  const admin = useSyncExternalStore(client.subscribe, client.getSnapshot);
  const [searchParams] = useSearchParams();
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
  const view =
    phase === "lobby"
      ? searchParams.get("step") === "picture" && canStart
        ? "picture"
        : "gather"
      : phase;
  const placedIds = state?.puzzle?.placements.map((p) => p.id) ?? [];
  const remaining = countGroups(placedIds, state?.links ?? []) - 1;
  const solvedSeconds =
    state?.puzzle && state.solvedAt !== null
      ? Math.max(Math.round((state.solvedAt - state.puzzle.startedAt) / 1000), 0)
      : null;

  return (
    <main className={styles.root}>
      <header className={styles.header}>
        <p className={styles.brand}>{APP_NAME}</p>
        <LiveStatus className={styles.connection}>
          {
            {
              connecting: "接続しています…",
              open: "",
              reconnecting: "接続が切れました。つなぎ直しています…",
              rejected: "この部屋はほかの人がひらいています",
              replaced: "別のタブで開いています",
            }[admin.status]
          }
        </LiveStatus>
      </header>

      {view === "gather" && (
        <Card as="section" className={styles.panel}>
          <h1 className={styles.title}>スマホでQRコードを読み取る</h1>
          <div className={styles.qr}>
            <QrCode value={joinUrl} label={`参加用のURLのQRコード: ${joinUrl}`} />
          </div>
          <p className={styles.code}>
            コード <strong className={styles.codeValue}>{roomId}</strong>
          </p>
          <p className={styles.count}>
            <span className={styles.countNumber}>{connected.length}</span>台が参加中
          </p>
          <DeviceList
            tiles={connected}
            onRemove={(id) => {
              client.remove(id);
            }}
          />
          <div className={styles.next}>
            {canStart ? (
              <LinkButton to="?step=picture" variant="primary">
                <ImageIcon weight="bold" aria-hidden="true" />
                絵を選ぶ
              </LinkButton>
            ) : (
              <p className={styles.note}>{PUZZLE_LIMITS.minTiles}台集まると、次へ進めます。</p>
            )}
          </div>
        </Card>
      )}

      {view === "picture" && (
        <Card as="section" className={styles.panel}>
          <h1 className={styles.title}>絵を選ぶ</h1>
          <form action={startAction} className={styles.form}>
            <fieldset className={styles.choices}>
              <legend>
                <VisuallyHidden>映す絵</VisuallyHidden>
              </legend>
              {SAMPLE_IMAGES.map((sample, i) => (
                <label key={sample.id} className={styles.choice}>
                  <input
                    className={styles.choiceInput}
                    type="radio"
                    name="image"
                    value={sample.id}
                    defaultChecked={i === 0}
                  />
                  <img src={sample.thumb} alt="" className={styles.thumb} />
                  <span className={styles.choiceLabel}>{sample.label}</span>
                  <span className={styles.choiceCheck}>
                    <ClayBadge tone="primary" icon="check" size="small" />
                  </span>
                </label>
              ))}
              {admin.uploadVersion !== null && (
                <label className={styles.choice}>
                  <input className={styles.choiceInput} type="radio" name="image" value="upload" />
                  <img
                    src={imageUrl(roomId, { kind: "upload", version: admin.uploadVersion })}
                    alt=""
                    className={styles.thumb}
                  />
                  <span className={styles.choiceLabel}>アップロードした画像</span>
                  <span className={styles.choiceCheck}>
                    <ClayBadge tone="primary" icon="check" size="small" />
                  </span>
                </label>
              )}
            </fieldset>
            <Button type="submit" variant="primary">
              {connected.length}台ではじめる
            </Button>
            <LiveStatus>{startMessage}</LiveStatus>
          </form>
          <div className={styles.secondary}>
            <Disclosure
              summary="自分の画像を使う"
              icon={<UploadSimpleIcon weight="bold" aria-hidden="true" />}
              panelClassName={styles.uploadPanel}
            >
              <form action={uploadAction} className={styles.form}>
                <label className={styles.field}>
                  アップロードする画像
                  <input type="file" name="file" accept="image/*" required />
                </label>
                <Button type="submit" disabled={uploading}>
                  {uploading ? "アップロード中…" : "アップロード"}
                </Button>
                <LiveStatus>{uploadMessage}</LiveStatus>
              </form>
            </Disclosure>
            <LinkButton to="?">
              <QrCodeIcon weight="bold" aria-hidden="true" />
              スマホを追加する
            </LinkButton>
          </div>
        </Card>
      )}

      {(view === "playing" || view === "solved") && state?.puzzle && (
        <Card as="section" className={styles.panel}>
          {view === "solved" && <ClayBadge tone="success" icon="check" />}
          <h1 className={styles.title}>{view === "solved" ? "完成！" : "ならべて、つなげよう"}</h1>
          <LiveStatus className={styles.progress}>
            {view === "solved"
              ? solvedSeconds !== null &&
                `かかった時間 ${Math.floor(solvedSeconds / 60)}分${solvedSeconds % 60}秒`
              : `あと${remaining}か所`}
          </LiveStatus>
          {view === "solved" ? (
            <LayoutPreview
              placements={state.puzzle.placements}
              tiles={state.tiles}
              imageUrl={imageUrl(roomId, state.puzzle.image)}
            />
          ) : (
            <Disclosure
              summary="正解の配置を見る"
              icon={<EyeIcon weight="bold" aria-hidden="true" />}
              panelClassName={styles.uploadPanel}
            >
              <LayoutPreview
                placements={state.puzzle.placements}
                tiles={state.tiles}
                imageUrl={imageUrl(roomId, state.puzzle.image)}
              />
            </Disclosure>
          )}
          <DeviceList
            tiles={state.tiles}
            statusOf={(tile) =>
              placedIds.includes(tile.id) ? (tile.connected ? "" : "接続なし") : "参加待ち"
            }
            onRemove={(id) => {
              client.remove(id);
            }}
          />
          <Disclosure
            summary="スマホを追加する"
            icon={<QrCodeIcon weight="bold" aria-hidden="true" />}
            panelClassName={styles.addPanel}
          >
            <div className={styles.qr}>
              <QrCode value={joinUrl} label={`参加用のURLのQRコード: ${joinUrl}`} />
            </div>
            <p className={styles.code}>
              コード <strong className={styles.codeValue}>{roomId}</strong>
            </p>
          </Disclosure>
          <form action={startAction} className={styles.secondary}>
            <input
              type="hidden"
              name="image"
              value={state.puzzle.image.kind === "sample" ? state.puzzle.image.id : "upload"}
            />
            <Button type="submit" variant={view === "solved" ? "primary" : "secondary"}>
              <ShuffleIcon weight="bold" aria-hidden="true" />
              {view === "solved" ? "もう一度" : "配置を変えてやり直す"}
            </Button>
            <Button
              onClick={() => {
                client.reset();
              }}
            >
              <ImageIcon weight="bold" aria-hidden="true" />
              絵を選び直す
            </Button>
          </form>
        </Card>
      )}
    </main>
  );
};
