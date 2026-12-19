import { useActionState } from "react";

import {
  ArrowCounterClockwiseIcon,
  CameraIcon,
  FilmStripIcon,
  PauseIcon,
  PlayIcon,
  StopIcon,
} from "@phosphor-icons/react";

import styles from "#/pages/puzzle/ui/LiveSource/LiveSource.module.css";
import { Button, LiveStatus } from "#/shared/ui/index.ts";

import type { PublishController, PublishSnapshot } from "#/features/publish-stream/index.ts";

type LiveSourceProps = {
  publisher: PublishController;
  publishing: PublishSnapshot;
  source: "camera" | "file";
};

export const LiveSource = ({ publisher, publishing, source }: LiveSourceProps) => {
  const [message, startAction, starting] = useActionState(
    async (_previous: string, form: FormData) => {
      const result = await publisher.start(form);
      return result;
    },
    "",
  );
  const live = publishing.status === "live";
  const unavailable = publishing.relayUrl === null;

  return (
    <div className={styles.root}>
      {live ? (
        <canvas ref={publisher.attachPreview} width={640} className={styles.preview} />
      ) : (
        <div className={styles.placeholder}>
          {source === "camera" ? (
            <CameraIcon weight="bold" aria-hidden="true" />
          ) : (
            <FilmStripIcon weight="bold" aria-hidden="true" />
          )}
        </div>
      )}
      {live && (
        <div className={styles.controls}>
          {publishing.kind === "file" && (
            <>
              <Button
                icon={
                  publishing.paused ? (
                    <PlayIcon weight="bold" aria-hidden="true" />
                  ) : (
                    <PauseIcon weight="bold" aria-hidden="true" />
                  )
                }
                onClick={() => {
                  publisher.togglePlayback();
                }}
              >
                {publishing.paused ? "Play" : "Pause"}
              </Button>
              <Button
                icon={<ArrowCounterClockwiseIcon weight="bold" aria-hidden="true" />}
                onClick={() => {
                  publisher.restartPlayback();
                }}
              >
                From the start
              </Button>
            </>
          )}
          <Button
            icon={<StopIcon weight="bold" aria-hidden="true" />}
            onClick={() => {
              publisher.stop();
            }}
          >
            {publishing.kind === "file" ? "Stop the video" : "Turn off the camera"}
          </Button>
        </div>
      )}
      {!live && source === "camera" && (
        <form action={startAction}>
          <input type="hidden" name="source" value="camera" />
          <Button
            type="submit"
            variant="primary"
            pending={starting}
            disabled={unavailable}
            icon={<CameraIcon weight="bold" aria-hidden="true" />}
          >
            Turn on the camera
          </Button>
        </form>
      )}
      {!live && source === "file" && (
        <form action={startAction} className={styles.fileForm}>
          <input type="hidden" name="source" value="file" />
          <label className={styles.field}>
            Video on this device
            <input type="file" name="file" accept="video/*" required />
          </label>
          <Button
            type="submit"
            variant="primary"
            pending={starting}
            disabled={unavailable}
            icon={<PlayIcon weight="bold" aria-hidden="true" />}
          >
            Play this video
          </Button>
        </form>
      )}
      <LiveStatus className={styles.status}>
        {message ||
          (publishing.status === "failed" && publishing.message) ||
          (publishing.room === "open" &&
            unavailable &&
            "Live video is not set up on this server") ||
          (live &&
            (publishing.tracks.length > 0
              ? `Sending to ${publishing.tracks.length} phones. Keep this tab open in front`
              : "Ready. Start to send it to the phones"))}
      </LiveStatus>
    </div>
  );
};
