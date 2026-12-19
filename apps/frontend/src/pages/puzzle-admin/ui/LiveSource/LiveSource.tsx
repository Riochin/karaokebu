import { useActionState, useId, useState } from "react";

import {
  ArrowCounterClockwiseIcon,
  ArrowsOutCardinalIcon,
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

import { VIDEO_EFFECTS } from "#/pages/puzzle-admin/model/effects.ts";
import { LayoutEditor } from "#/pages/puzzle-admin/ui/LayoutEditor/index.ts";
import styles from "#/pages/puzzle-admin/ui/LiveSource/LiveSource.module.css";
import { UploadErrorDialog } from "#/pages/puzzle-admin/ui/UploadErrorDialog/index.ts";
import { Button, LiveStatus, Spinner } from "#/shared/ui/index.ts";

import type {
  PublishController,
  PublishSnapshot,
} from "#/pages/puzzle-admin/model/publish-controller.ts";

import type { Placement } from "tiling-puzzle";
import type { RoomTile } from "websocket-contract";

type LiveSourceProps = {
  publisher: PublishController;
  publishing: PublishSnapshot;
  source: "camera" | "file";
  crops?: "toggle" | "shown";
  layout?: {
    placements: readonly Placement[];
    tiles: readonly RoomTile[];
    onArrange: (placements: readonly Placement[]) => void;
  };
};

export const LiveSource = ({ publisher, publishing, source, crops, layout }: LiveSourceProps) => {
  const [started, startAction, starting] = useActionState(
    async (_previous: { at: number; message: string }, form: FormData) => ({
      at: Date.now(),
      message: await publisher.start(form),
    }),
    { at: 0, message: "" },
  );
  const stopId = useId();
  const stopTitleId = useId();
  const [arranging, setArranging] = useState(false);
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
          {arranging && layout && publishing.source && (
            <LayoutEditor
              key={layout.placements.map((p) => p.id).join(",")}
              source={publishing.source}
              placements={layout.placements}
              tiles={layout.tiles}
              onCancel={() => {
                setArranging(false);
              }}
              onDone={(placements) => {
                layout.onArrange(placements);
                setArranging(false);
              }}
            />
          )}
          {!arranging && crops && publishing.source && publishing.crops.length > 0 && (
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
      {live && (publishing.kind === "file" || layout) && !arranging && (
        <div className={styles.controls}>
          {layout && (
            <Button
              className={styles.control}
              aria-label="Rearrange the phones"
              onClick={() => {
                setArranging(true);
              }}
            >
              <ArrowsOutCardinalIcon weight="bold" aria-hidden="true" />
            </Button>
          )}
          {publishing.kind === "file" && (
            <>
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
            </>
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
