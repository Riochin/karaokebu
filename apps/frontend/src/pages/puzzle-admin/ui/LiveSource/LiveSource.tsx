import { useActionState, useId, useState } from "react";

import {
  ArrowCounterClockwiseIcon,
  CameraIcon,
  CameraSlashIcon,
  EyeIcon,
  EyeSlashIcon,
  FilmStripIcon,
  PauseIcon,
  PlayIcon,
  SpeakerHighIcon,
  SpeakerSlashIcon,
  StopIcon,
  XIcon,
} from "@phosphor-icons/react";
import { CENTERED, dragCrops, type TileCrop, type Vec } from "tiling-puzzle";

import { VIDEO_EFFECTS } from "#/pages/puzzle-admin/model/effects.ts";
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
  const [drag, setDrag] = useState<{
    anchor: Vec;
    crops: readonly TileCrop[];
    from: Vec | null;
    offset: Vec;
  }>({ anchor: CENTERED, crops: [], from: null, offset: { x: 0, y: 0 } });
  const offset = drag.crops === publishing.crops ? drag.offset : { x: 0, y: 0 };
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
            {publishing.sound !== null && (
              <label className={styles.soundToggle}>
                <input
                  type="checkbox"
                  className={styles.input}
                  checked={publishing.sound}
                  aria-label="Play the sound on the phones"
                  onChange={() => {
                    publisher.toggleSound();
                  }}
                />
                {publishing.sound ? (
                  <SpeakerHighIcon className={motion.pop} weight="bold" aria-hidden="true" />
                ) : (
                  <SpeakerSlashIcon className={motion.pop} weight="bold" aria-hidden="true" />
                )}
              </label>
            )}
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
                aria-label={publishing.paused ? "Turn on the camera" : "Turn off the camera"}
                onClick={() => {
                  publisher.togglePlayback();
                }}
              >
                {publishing.paused ? (
                  <CameraIcon weight="bold" aria-hidden="true" />
                ) : (
                  <CameraSlashIcon weight="bold" aria-hidden="true" />
                )}
              </button>
            )}
          </div>
          {crops && publishing.source && publishing.crops.length > 0 && (
            <svg
              className={styles.crops}
              viewBox={`0 0 ${publishing.source.width} ${publishing.source.height}`}
              role="img"
              aria-label={`Where the ${publishing.crops.length} phones are in the video. Drag to move`}
              data-dragging={drag.from !== null}
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId);
                setDrag({
                  anchor: publishing.anchor,
                  crops: publishing.crops,
                  from: { x: event.clientX, y: event.clientY },
                  offset: { x: 0, y: 0 },
                });
              }}
              onPointerMove={(event) => {
                const { from } = drag;
                const video = publishing.source;
                if (!from || !video || drag.crops !== publishing.crops) {
                  return;
                }
                const scale = video.width / event.currentTarget.getBoundingClientRect().width;
                const moved = dragCrops(video, publishing.crops, {
                  x: (event.clientX - from.x) * scale,
                  y: (event.clientY - from.y) * scale,
                });
                setDrag({ ...drag, ...moved });
              }}
              onPointerUp={() => {
                if (!drag.from || drag.crops !== publishing.crops) {
                  return;
                }
                setDrag({ ...drag, from: null });
                if (drag.offset.x !== 0 || drag.offset.y !== 0) {
                  publisher.moveCrops(drag.anchor);
                }
              }}
              onPointerCancel={() => {
                setDrag({ ...drag, crops: [], from: null });
              }}
            >
              <g transform={`translate(${offset.x} ${offset.y})`}>
                {publishing.crops.map(({ track, source: crop }) => (
                  <rect key={track} x={crop.x} y={crop.y} width={crop.width} height={crop.height} />
                ))}
              </g>
            </svg>
          )}
        </div>
      )}
      {live && (
        <fieldset className={styles.effects}>
          <legend className={styles.effectsLegend}>Effect</legend>
          {VIDEO_EFFECTS.map((effect) => (
            <label key={effect} className={styles.effect}>
              <input
                type="radio"
                name="effect"
                value={effect}
                checked={publishing.effect === effect}
                className={styles.input}
                onChange={(event) => {
                  publisher.setEffect(event.currentTarget.value);
                }}
              />
              {
                {
                  blur: "Blur",
                  grayscale: "Black & white",
                  invert: "Invert",
                  none: "None",
                  sepia: "Sepia",
                }[effect]
              }
            </label>
          ))}
        </fieldset>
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
          <Button className={styles.control} aria-label="Stop the video" popoverTarget={stopId}>
            <StopIcon weight="bold" aria-hidden="true" />
          </Button>
          {!crops && (
            <form action={startAction}>
              <input type="hidden" name="source" value="file" />
              <label className={styles.replace} aria-busy={starting}>
                <input
                  className={styles.input}
                  type="file"
                  name="file"
                  accept="video/*"
                  disabled={starting}
                  onChange={(event) => {
                    event.currentTarget.form?.requestSubmit();
                  }}
                />
                <FilmStripIcon weight="bold" aria-hidden="true" />
                Change video
              </label>
            </form>
          )}
        </div>
      )}
      {!live && source === "camera" && (
        <form action={startAction} className={styles.form}>
          <input type="hidden" name="source" value="camera" />
          <button type="submit" className={styles.tile} disabled={starting} aria-busy={starting}>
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
            {starting ? <Spinner /> : <FilmStripIcon weight="duotone" aria-hidden="true" />}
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
          Are you sure?
        </h2>
        <Button
          variant="primary"
          icon={<StopIcon weight="bold" aria-hidden="true" />}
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
          <XIcon weight="bold" aria-hidden="true" />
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
