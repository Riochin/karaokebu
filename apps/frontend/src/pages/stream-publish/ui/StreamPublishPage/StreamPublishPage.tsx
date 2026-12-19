import { useActionState, useSyncExternalStore } from "react";

import { Link } from "react-router";

import styles from "#/pages/stream-publish/ui/StreamPublishPage/StreamPublishPage.module.css";
import { broadcastPath, DEFAULT_RELAY_URL } from "#/shared/lib/moq/index.ts";
import { Button, Hint, LiveStatus, Section } from "#/shared/ui/index.ts";

import type { PublishController } from "#/pages/stream-publish/model/controller.ts";

type StreamPublishPageProps = {
  roomId: string;
  controller: PublishController;
};

export const StreamPublishPage = ({ roomId, controller }: StreamPublishPageProps) => {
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
      <h1 className={styles.title}>Video stream for room {roomId}</h1>
      <LiveStatus>
        {
          {
            failed: state.message || "Not streaming",
            idle: "Not streaming",
            live:
              state.tracks.length > 0
                ? "Live"
                : "Live, but no tile tracks until the host starts the puzzle",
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
          <p className={styles.mono}>
            Room:{" "}
            {
              {
                connecting: "connecting…",
                open: "connected",
                reconnecting: "reconnecting…",
                rejected: "another publisher is already in this room",
                replaced: "opened in another tab",
              }[state.room]
            }
            <br />
            {state.plan && state.plan.tiles.length > 0
              ? `Crop plan: layout ${state.plan.layoutVersion}, ${state.plan.tiles.length} tiles, switches at ${new Date(state.plan.switchAt).toLocaleTimeString()}`
              : "Crop plan: none yet. The tiles in the room get their tracks once the host starts the puzzle."}
          </p>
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
          {state.source && (
            <p className={styles.mono}>
              broadcast: {broadcastPath(roomId)}
              <br />
              Source {state.source.width} × {state.source.height} · {state.tracks.length} tracks
              {state.work && (
                <>
                  <br />
                  Crop and submit per frame: avg {state.work.avgMs.toFixed(1)} ms · max{" "}
                  {state.work.maxMs.toFixed(1)} ms
                  <br />
                  {Math.round(state.work.kbps)} kbps in total · dropped {state.work.dropped}
                </>
              )}
            </p>
          )}
          {state.tracks.length > 0 && (
            <table className={styles.tracks}>
              <thead>
                <tr>
                  <th scope="col">Track</th>
                  <th scope="col">Crop (source px)</th>
                  <th scope="col">Output</th>
                  <th scope="col">Rotation</th>
                  <th scope="col">fps</th>
                  <th scope="col">kbps</th>
                </tr>
              </thead>
              <tbody>
                {state.tracks.map(({ plan: { track, source, output, rotation }, fps, kbps }) => (
                  <tr key={track}>
                    <td>
                      <Link
                        to={`/dev/streams/${roomId}/watch?${new URLSearchParams({ track }).toString()}`}
                        target="_blank"
                      >
                        {track}
                      </Link>
                    </td>
                    <td>
                      {Math.round(source.width)} × {Math.round(source.height)} at{" "}
                      {Math.round(source.x)}, {Math.round(source.y)}
                    </td>
                    <td>
                      {output.width} × {output.height}
                    </td>
                    <td>{rotation}°</td>
                    <td>{fps}</td>
                    <td>{Math.round(kbps)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Section>
      </div>
    </main>
  );
};
