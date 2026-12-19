import { useActionState, useSyncExternalStore } from "react";

import { Form } from "react-router";
import { MOQ_RELAY_URL } from "websocket-contract";

import styles from "#/pages/stream-watch/ui/StreamWatchPage/StreamWatchPage.module.css";
import { broadcastPath } from "#/shared/lib/moq/index.ts";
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
      <h1 className={styles.title}>Watch {streamId}</h1>
      <LiveStatus>
        {
          {
            connecting: "Connecting to the relay…",
            failed: state.message || "Not watching",
            idle: "Not watching",
            live: "Watching",
            waiting: "Waiting for the stream…",
          }[state.status]
        }
      </LiveStatus>

      <Section title="Track" align="start">
        <Form method="get" className={styles.form}>
          <label className={styles.field}>
            Track name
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
            Use video for the whole picture, or tile/&lt;device ID&gt; (for example tile/p1) for one
            device.
          </Hint>
          <div className={styles.actions}>
            <Button type="submit">Switch track</Button>
          </div>
        </Form>
      </Section>

      <Section title="Watch settings" align="start">
        <form action={startAction} className={styles.form}>
          <label className={styles.field}>
            Relay URL
            <input
              type="url"
              name="relayUrl"
              required
              autoComplete="off"
              defaultValue={MOQ_RELAY_URL}
              className={styles.input}
            />
          </label>
          <label className={styles.field}>
            Subscribe token
            <input
              type="password"
              name="relayToken"
              autoComplete="off"
              aria-describedby="relay-token-hint"
              className={styles.input}
            />
          </label>
          <Hint id="relay-token-hint">
            Added to the end of the URL. Leave it empty for a relay without auth. It is not saved.
          </Hint>
          <div className={styles.actions}>
            <Button type="submit" disabled={starting}>
              {active ? "Reconnect" : "Start watching"}
            </Button>
            {active && (
              <Button
                onClick={() => {
                  controller.stop();
                }}
              >
                Stop
              </Button>
            )}
          </div>
          <LiveStatus>{startMessage}</LiveStatus>
        </form>
      </Section>

      <Section title="Received video" align="start">
        {active ? (
          <canvas
            ref={controller.attachCanvas}
            width={1280}
            height={720}
            className={styles.screen}
            aria-label="Received video"
          />
        ) : (
          <p>The video appears here once you start watching.</p>
        )}
        <p className={styles.mono}>
          broadcast: {broadcastPath(streamId)} · track: {track}
          {state.resolution && (
            <>
              <br />
              {state.resolution.width} × {state.resolution.height}
            </>
          )}
          {state.stats && (
            <>
              <br />
              {state.stats.fps} fps · delay{" "}
              {state.stats.delayMs === null ? "-" : `${Math.round(state.stats.delayMs)} ms`}{" "}
              (includes clock difference between devices) · dropped {state.stats.dropped}
            </>
          )}
        </p>
      </Section>
    </main>
  );
};
