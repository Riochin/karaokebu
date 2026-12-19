import { useActionState, useId } from "react";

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
  XIcon,
} from "@phosphor-icons/react";

import styles from "#/pages/puzzle-admin/ui/LiveSource/LiveSource.module.css";
import { UploadErrorDialog } from "#/pages/puzzle-admin/ui/UploadErrorDialog/index.ts";
import motion from "#/shared/styles/icon-motion.module.css";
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
  const stopId = useId();
  const stopTitleId = useId();
  const live = publishing.status === "live";

  return (
    <div className={styles.root}>
      {live && (
        <div
          className={styles.stage}
          data-camera-off={publishing.kind === "camera" && publishing.paused ? "" : undefined}
        >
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
                <EyeIcon
                  weight="bold"
                  aria-hidden="true"
                  className={`${styles.cropsOff} ${motion.blink}`}
                />
                <EyeSlashIcon
                  weight="bold"
                  aria-hidden="true"
                  className={`${styles.cropsOn} ${motion.blink}`}
                />
              </label>
            )}
            {publishing.kind !== "file" && (
              <button
                type="button"
                className={styles.action}
                aria-label={publishing.paused ? "Turn on the camera" : "Turn off the camera"}
                onClick={() => {
                  publisher.togglePlayback();
                }}
              >
                {publishing.paused ? (
                  <CameraIcon className={motion.pop} weight="bold" aria-hidden="true" />
                ) : (
                  <CameraSlashIcon className={motion.pop} weight="bold" aria-hidden="true" />
                )}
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
              <PlayIcon className={motion.nudgeRight} weight="bold" aria-hidden="true" />
            ) : (
              <PauseIcon className={motion.pop} weight="bold" aria-hidden="true" />
            )}
          </Button>
          <Button
            className={styles.control}
            aria-label="From the start"
            onClick={() => {
              publisher.restartPlayback();
            }}
          >
            <ArrowCounterClockwiseIcon className={motion.rewind} weight="bold" aria-hidden="true" />
          </Button>
          <Button className={styles.control} aria-label="Stop the video" popoverTarget={stopId}>
            <StopIcon className={motion.pop} weight="bold" aria-hidden="true" />
          </Button>
        </div>
      )}
      {!live && source === "camera" && (
        <form action={startAction} className={styles.form}>
          <input type="hidden" name="source" value="camera" />
          <button type="submit" className={styles.tile} disabled={starting} aria-busy={starting}>
            {starting ? (
              <Spinner />
            ) : (
              <CameraIcon
                className={`${motion.duotone} ${motion.pop}`}
                weight="duotone"
                aria-hidden="true"
              />
            )}
            <span className={styles.tileLabel}>Turn on the camera</span>
          </button>
        </form>
      )}
      {!live && source === "file" && (
        <form action={startAction} className={styles.form}>
          <input type="hidden" name="source" value="file" />
          <label className={styles.tile} aria-busy={starting}>
            <input
              ref={(input) => {
                if (publishing.kind === "file" && document.activeElement === document.body) {
                  input?.focus();
                }
              }}
              className={styles.input}
              type="file"
              name="file"
              accept="video/*"
              disabled={starting}
              onChange={(event) => {
                event.currentTarget.form?.requestSubmit();
              }}
            />
            {starting ? (
              <Spinner />
            ) : (
              <FilmStripIcon
                className={`${motion.duotone} ${motion.nudgeRight}`}
                weight="duotone"
                aria-hidden="true"
              />
            )}
            <span className={styles.tileLabel}>Choose a video</span>
          </label>
        </form>
      )}
      <LiveStatus className={styles.status}>
        {(source === "camera" && started.message) ||
          (publishing.status === "failed" && publishing.message) ||
          (live && publishing.crops.length === 0 && "Ready. Start to send it to the phones")}
      </LiveStatus>
      <div
        id={stopId}
        popover="auto"
        role="alertdialog"
        aria-labelledby={stopTitleId}
        className={styles.stopDialog}
      >
        <h2 id={stopTitleId} className={styles.stopTitle}>
          Stop the video?
        </h2>
        <Button
          variant="primary"
          icon={<StopIcon className={motion.pop} weight="bold" aria-hidden="true" />}
          popoverTarget={stopId}
          popoverTargetAction="hide"
          onClick={() => {
            publisher.stop();
          }}
        >
          Stop the video
        </Button>
        <Button
          className={styles.stopClose}
          popoverTarget={stopId}
          popoverTargetAction="hide"
          aria-label="Keep playing"
        >
          <XIcon className={motion.turn} weight="bold" aria-hidden="true" />
        </Button>
      </div>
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
