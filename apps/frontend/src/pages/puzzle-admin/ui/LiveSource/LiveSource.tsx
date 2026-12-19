import { useActionState } from "react";

import {
  ArrowCounterClockwiseIcon,
  CameraIcon,
  CameraSlashIcon,
  EyeIcon,
  EyeSlashIcon,
  FilmStripIcon,
  PauseIcon,
  PlayIcon,
  StopIcon,
} from "@phosphor-icons/react";

import styles from "#/pages/puzzle-admin/ui/LiveSource/LiveSource.module.css";
import { UploadErrorDialog } from "#/pages/puzzle-admin/ui/UploadErrorDialog/index.ts";
import { Button, LiveStatus, Spinner } from "#/shared/ui/index.ts";

import type {
  PublishController,
  PublishSnapshot,
} from "#/pages/puzzle-admin/model/publish-controller.ts";

type LiveSourceProps = {
  publisher: PublishController;
  publishing: PublishSnapshot;
  source: "camera" | "file";
  crops?: "toggle" | "shown";
};

export const LiveSource = ({ publisher, publishing, source, crops }: LiveSourceProps) => {
  const [started, startAction, starting] = useActionState(
    async (_previous: { at: number; message: string }, form: FormData) => ({
      at: Date.now(),
      message: await publisher.start(form),
    }),
    { at: 0, message: "" },
  );
  const live = publishing.status === "live";
  const unavailable = publishing.relayUrl === null;

  return (
    <div className={styles.root}>
      {live && (
        <div className={styles.stage}>
          <canvas
            ref={publisher.attachSourcePreview}
            width={640}
            className={styles.preview}
            aria-label={source === "camera" ? "Camera preview" : "Video preview"}
          />
          <div className={styles.stageActions}>
            {crops === "toggle" && publishing.source && publishing.crops.length > 0 && (
              <label className={styles.cropsToggle}>
                <input
                  type="checkbox"
                  className={styles.input}
                  aria-label="Show where each phone is"
                />
                <EyeIcon weight="bold" aria-hidden="true" className={styles.cropsOff} />
                <EyeSlashIcon weight="bold" aria-hidden="true" className={styles.cropsOn} />
              </label>
            )}
            {publishing.kind !== "file" && (
              <button
                type="button"
                className={styles.action}
                aria-label="Turn off the camera"
                onClick={() => {
                  publisher.stop();
                }}
              >
                <CameraSlashIcon weight="bold" aria-hidden="true" />
              </button>
            )}
          </div>
          {crops && publishing.source && publishing.crops.length > 0 && (
            <svg
              className={styles.crops}
              viewBox={`0 0 ${publishing.source.width} ${publishing.source.height}`}
              role="img"
              aria-label={`Where the ${publishing.crops.length} phones are in the video`}
            >
              {publishing.crops.map(({ track, source: crop }) => (
                <rect key={track} x={crop.x} y={crop.y} width={crop.width} height={crop.height} />
              ))}
            </svg>
          )}
        </div>
      )}
      {live && publishing.kind === "file" && (
        <div className={styles.controls}>
          <Button
            className={styles.control}
            aria-label={publishing.paused ? "Play" : "Pause"}
            onClick={() => {
              publisher.togglePlayback();
            }}
          >
            {publishing.paused ? (
              <PlayIcon weight="bold" aria-hidden="true" />
            ) : (
              <PauseIcon weight="bold" aria-hidden="true" />
            )}
          </Button>
          <Button
            className={styles.control}
            aria-label="From the start"
            onClick={() => {
              publisher.restartPlayback();
            }}
          >
            <ArrowCounterClockwiseIcon weight="bold" aria-hidden="true" />
          </Button>
          <Button
            className={styles.control}
            aria-label="Stop the video"
            onClick={() => {
              publisher.stop();
            }}
          >
            <StopIcon weight="bold" aria-hidden="true" />
          </Button>
        </div>
      )}
      {!live && source === "camera" && (
        <form action={startAction} className={styles.form}>
          <input type="hidden" name="source" value="camera" />
          <button
            type="submit"
            className={styles.tile}
            disabled={unavailable || starting}
            aria-busy={starting}
          >
            {starting ? <Spinner /> : <CameraIcon weight="duotone" aria-hidden="true" />}
            <span className={styles.tileLabel}>Turn on the camera</span>
          </button>
        </form>
      )}
      {!live && source === "file" && (
        <form action={startAction} className={styles.form}>
          <input type="hidden" name="source" value="file" />
          <label className={styles.tile} aria-busy={starting}>
            <input
              className={styles.input}
              type="file"
              name="file"
              accept="video/*"
              disabled={unavailable || starting}
              onChange={(event) => {
                event.currentTarget.form?.requestSubmit();
              }}
            />
            {starting ? <Spinner /> : <FilmStripIcon weight="duotone" aria-hidden="true" />}
            <span className={styles.tileLabel}>Choose a video</span>
          </label>
        </form>
      )}
      <LiveStatus className={styles.status}>
        {(source === "camera" && started.message) ||
          (publishing.status === "failed" && publishing.message) ||
          (publishing.room === "open" &&
            unavailable &&
            "Live video is not set up on this server") ||
          (live && publishing.crops.length === 0 && "Ready. Start to send it to the phones")}
      </LiveStatus>
      {source === "file" && started.message !== "" && (
        <UploadErrorDialog
          key={started.at}
          kind="video"
          message={started.message}
          uploadAction={startAction}
        />
      )}
    </div>
  );
};
