import { useActionState, useSyncExternalStore } from "react";

import styles from "#/pages/stream-publish/ui/StreamPublishPage/StreamPublishPage.module.css";
import { broadcastPath, DEFAULT_RELAY_URL, VIDEO_TRACK } from "#/shared/lib/moq/index.ts";
import { Button, Hint, LiveStatus, Section } from "#/shared/ui/index.ts";

import type { PublishController } from "#/pages/stream-publish/model/controller.ts";

type StreamPublishPageProps = {
  streamId: string;
  controller: PublishController;
};

export const StreamPublishPage = ({ streamId, controller }: StreamPublishPageProps) => {
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  const [startMessage, startAction, starting] = useActionState(
    async (_previous: string, form: FormData) => {
      const message = await controller.start(form);
      return message;
    },
    "",
  );
  const live = state.status === "live";

  return (
    <main className={styles.root}>
      <h1 className={styles.title}>映像配信 {streamId}</h1>
      <LiveStatus>
        {
          {
            failed: state.message || "配信していません",
            idle: "配信していません",
            live: "配信中",
            starting: "配信を始めています…",
          }[state.status]
        }
      </LiveStatus>

      <div className={styles.columns}>
        <Section title="配信の設定" align="start">
          <form action={startAction} className={styles.form}>
            <label className={styles.field}>
              relay の URL
              <input
                type="url"
                name="relayUrl"
                required
                autoComplete="off"
                defaultValue={DEFAULT_RELAY_URL}
                className={styles.input}
              />
            </label>
            <label className={styles.field}>
              publish 用のトークン
              <input
                type="password"
                name="relayToken"
                autoComplete="off"
                aria-describedby="relay-token-hint"
                className={styles.input}
              />
            </label>
            <Hint id="relay-token-hint">
              URL の末尾に付けてつなぎます。このトークンはこの画面にだけ貼ります。保存はしません。
            </Hint>
            <fieldset className={styles.fieldset}>
              <legend>元の映像</legend>
              <label>
                <input type="radio" name="source" value="pattern" defaultChecked /> テストパターン
                (1920 × 1080)
              </label>
              <label>
                <input type="radio" name="source" value="screen" /> 画面・ウィンドウ・タブを共有
              </label>
            </fieldset>
            <div className={styles.actions}>
              <Button type="submit" disabled={starting}>
                {live ? "設定を変えて始め直す" : "配信を始める"}
              </Button>
              {live && (
                <Button
                  onClick={() => {
                    controller.stop();
                  }}
                >
                  止める
                </Button>
              )}
            </div>
            <LiveStatus>{startMessage}</LiveStatus>
          </form>
        </Section>

        <Section title="配信している映像" align="start">
          {live ? (
            <canvas
              ref={controller.attachPreview}
              width={640}
              height={360}
              className={styles.preview}
              aria-label="配信している映像のプレビュー"
            />
          ) : (
            <p>配信を始めると、ここに映像が出ます。</p>
          )}
          {state.source && state.output && state.stats && (
            <p className={styles.mono}>
              broadcast: {broadcastPath(streamId)} ・ track: {VIDEO_TRACK}
              <br />
              元の映像 {state.source.width} × {state.source.height} → 送る映像 {state.output.width}{" "}
              × {state.output.height}
              <br />
              {Math.round(state.stats.kbps)} kbps ・ {state.stats.frames} フレーム ・ 間引き{" "}
              {state.stats.dropped}
            </p>
          )}
        </Section>
      </div>
    </main>
  );
};
