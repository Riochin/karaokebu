import { useActionState, useSyncExternalStore } from "react";

import { Form } from "react-router";

import styles from "#/pages/stream-watch/ui/StreamWatchPage/StreamWatchPage.module.css";
import { broadcastPath, DEFAULT_RELAY_URL } from "#/shared/lib/moq/index.ts";
import { Button, Hint, LiveStatus, Section } from "#/shared/ui/index.ts";

import type { WatchController } from "#/pages/stream-watch/model/controller.ts";

type StreamWatchPageProps = {
  streamId: string;
  track: string;
  controller: WatchController;
};

export const StreamWatchPage = ({ streamId, track, controller }: StreamWatchPageProps) => {
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  const [startMessage, startAction, starting] = useActionState(
    async (_previous: string, form: FormData) => {
      const message = await controller.start(form);
      return message;
    },
    "",
  );
  const active = state.status === "live" || state.status === "waiting";

  return (
    <main className={styles.root}>
      <h1 className={styles.title}>映像受信 {streamId}</h1>
      <LiveStatus>
        {
          {
            connecting: "relay につないでいます…",
            failed: state.message || "受信していません",
            idle: "受信していません",
            live: "受信中",
            waiting: "配信を待っています…",
          }[state.status]
        }
      </LiveStatus>

      <Section title="受け取る track" align="start">
        <Form method="get" className={styles.form}>
          <label className={styles.field}>
            track の名前
            <input
              name="track"
              required
              autoComplete="off"
              defaultValue={track}
              aria-describedby="track-hint"
              className={styles.input}
            />
          </label>
          <Hint id="track-hint">
            全体の映像は video、端末ごとの映像は tile/&lt;端末の ID&gt; (例: tile/p1) です。
          </Hint>
          <div className={styles.actions}>
            <Button type="submit">track を切り替える</Button>
          </div>
        </Form>
      </Section>

      <Section title="受信の設定" align="start">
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
            subscribe 用のトークン
            <input
              type="password"
              name="relayToken"
              autoComplete="off"
              aria-describedby="relay-token-hint"
              className={styles.input}
            />
          </label>
          <Hint id="relay-token-hint">
            URL の末尾に付けてつなぎます。認証のない relay なら空のままにします。保存はしません。
          </Hint>
          <div className={styles.actions}>
            <Button type="submit" disabled={starting}>
              {active ? "つなぎ直す" : "受信を始める"}
            </Button>
            {active && (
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

      <Section title="受信した映像" align="start">
        {active ? (
          <canvas
            ref={controller.attachCanvas}
            width={1280}
            height={720}
            className={styles.screen}
            aria-label="受信した映像"
          />
        ) : (
          <p>受信を始めると、ここに映像が出ます。</p>
        )}
        <p className={styles.mono}>
          broadcast: {broadcastPath(streamId)} ・ track: {track}
          {state.resolution && (
            <>
              <br />
              {state.resolution.width} × {state.resolution.height}
            </>
          )}
          {state.stats && (
            <>
              <br />
              {state.stats.fps} fps ・ 遅れ{" "}
              {state.stats.delayMs === null ? "-" : `${Math.round(state.stats.delayMs)} ms`}{" "}
              (端末の時計の差を含む) ・ 捨てたフレーム {state.stats.dropped}
            </>
          )}
        </p>
      </Section>
    </main>
  );
};
