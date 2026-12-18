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
      <h1 className={styles.title}>Video stream {streamId}</h1>
      <LiveStatus>
        {
          {
            failed: state.message || "Not streaming",
            idle: "Not streaming",
            live: "Live",
            starting: "Starting the stream…",
          }[state.status]
        }
      </LiveStatus>

      <div className={styles.columns}>
        <Section title="Stream settings" align="start">
          <form action={startAction} className={styles.form}>
            <label className={styles.field}>
              Relay URL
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
              Publish token
              <input
                type="password"
                name="relayToken"
                autoComplete="off"
                aria-describedby="relay-token-hint"
                className={styles.input}
              />
            </label>
            <Hint id="relay-token-hint">
              Added to the end of the URL. Paste this token only on this page. It is not saved.
            </Hint>
            <fieldset className={styles.fieldset}>
              <legend>Source video</legend>
              <label>
                <input type="radio" name="source" value="pattern" defaultChecked /> Test pattern
                (1920 × 1080)
              </label>
              <label>
                <input type="radio" name="source" value="screen" /> Share a screen, window, or tab
              </label>
              <label>
                <input type="radio" name="source" value="whep" /> Receive over WebRTC (WHEP)
              </label>
              <label className={styles.field}>
                WHEP URL
                <input
                  type="url"
                  name="whepUrl"
                  autoComplete="off"
                  placeholder="https://…"
                  className={styles.input}
                />
              </label>
              <label className={styles.field}>
                WHEP token
                <input
                  type="password"
                  name="whepToken"
                  autoComplete="off"
                  aria-describedby="whep-token-hint"
                  className={styles.input}
                />
              </label>
              <Hint id="whep-token-hint">
                Used only when receiving over WebRTC. Sent as a Bearer token. It is not saved.
              </Hint>
            </fieldset>
            <div className={styles.actions}>
              <Button type="submit" disabled={starting}>
                {live ? "Restart with new settings" : "Start streaming"}
              </Button>
              {live && (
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

        <Section title="Stream output" align="start">
          {live ? (
            <canvas
              ref={controller.attachPreview}
              width={640}
              height={360}
              className={styles.preview}
              aria-label="Preview of the stream output"
            />
          ) : (
            <p>The video appears here once you start streaming.</p>
          )}
          {state.source && state.output && state.stats && (
            <p className={styles.mono}>
              broadcast: {broadcastPath(streamId)} · track: {VIDEO_TRACK}
              <br />
              Source {state.source.width} × {state.source.height} → output {state.output.width} ×{" "}
              {state.output.height}
              <br />
              {Math.round(state.stats.kbps)} kbps · {state.stats.frames} frames · dropped{" "}
              {state.stats.dropped}
            </p>
          )}
        </Section>
      </div>
    </main>
  );
};
