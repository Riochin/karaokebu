import { useActionState, useId, useDeferredValue, useSyncExternalStore } from "react";

import {
  BroadcastIcon,
  EyeIcon,
  FilmStripIcon,
  ImageIcon,
  PlayIcon,
  QrCodeIcon,
  ShuffleIcon,
  UploadSimpleIcon,
  XIcon,
} from "@phosphor-icons/react";
import { Link, useSearchParams } from "react-router";
import { countGroups } from "tiling-puzzle";
import { PUZZLE_LIMITS } from "websocket-contract";

import { mediaUrl, SAMPLE_IMAGES } from "#/pages/puzzle/model/media.ts";
import { DeviceList } from "#/pages/puzzle/ui/DeviceList/index.ts";
import { LayoutPreview } from "#/pages/puzzle/ui/LayoutPreview/index.ts";
import { LiveCamera } from "#/pages/puzzle/ui/LiveCamera/index.ts";
import styles from "#/pages/puzzle/ui/PuzzleAdminPage/PuzzleAdminPage.module.css";
import { RoomCode } from "#/pages/puzzle/ui/RoomCode/index.ts";
import {
  BackButton,
  Button,
  ClayBadge,
  Disclosure,
  LiveStatus,
  QrCode,
  Screen,
  VisuallyHidden,
} from "#/shared/ui/index.ts";

import type { PublishController } from "#/features/publish-stream/index.ts";
import type { AdminClient } from "#/pages/puzzle/model/admin-client.ts";

type PuzzleAdminPageProps = {
  roomId: string;
  joinUrl: string;
  client: AdminClient;
  publisher: PublishController;
};

export const PuzzleAdminPage = ({ roomId, joinUrl, client, publisher }: PuzzleAdminPageProps) => {
  const admin = useDeferredValue(useSyncExternalStore(client.subscribe, client.getSnapshot));
  const publishing = useSyncExternalStore(publisher.subscribe, publisher.getSnapshot);
  const [searchParams] = useSearchParams();
  const modeParam = searchParams.get("mode");
  const mode = modeParam === "video" || modeParam === "live" ? modeParam : "image";
  const startFormId = useId();
  const addPhoneId = useId();
  const [uploadMessage, uploadAction, uploading] = useActionState(
    async (_previous: string, form: FormData) => {
      const message = await client.upload(mode === "video" ? "video" : "image", form);
      return message;
    },
    "",
  );
  const [startMessage, startAction, starting] = useActionState(
    (_previous: string, form: FormData) => client.start(form),
    "",
  );
  const { state } = admin;
  const phase = state?.phase ?? "lobby";
  const connected = state?.tiles.filter((t) => t.connected) ?? [];
  const canStart =
    admin.status === "open" &&
    connected.length >= PUZZLE_LIMITS.minTiles &&
    connected.length <= PUZZLE_LIMITS.maxTiles &&
    connected.every((t) => t.ready);
  const view =
    phase === "lobby"
      ? searchParams.get("step") === "picture" && canStart
        ? "picture"
        : "gather"
      : phase;
  const placedIds = state?.puzzle?.placements.map((p) => p.id) ?? [];
  const remaining = countGroups(placedIds, state?.links ?? []) - 1;
  const previewUrl = state?.puzzle ? mediaUrl(roomId, state.puzzle.image) : null;
  const previewMedia =
    state?.puzzle && previewUrl
      ? ({
          kind: state.puzzle.image.kind === "video" ? "video" : "image",
          url: previewUrl,
        } as const)
      : null;
  const solvedSeconds =
    state?.puzzle && state.solvedAt !== null
      ? Math.max(Math.round((state.solvedAt - state.puzzle.startedAt) / 1000), 0)
      : null;

  return (
    <Screen
      step={view}
      fit={view !== "picture"}
      status={
        <>
          <LiveStatus className={styles.connection}>
            {
              {
                connecting: "Connecting…",
                open: "",
                reconnecting: "Connection lost. Reconnecting…",
                rejected: "Someone else is hosting this room",
                replaced: "Open in another tab",
              }[admin.status]
            }
          </LiveStatus>
          {(view === "playing" || view === "solved") && (
            <Button
              className={styles.addCompact}
              popoverTarget={addPhoneId}
              icon={<QrCodeIcon weight="bold" aria-hidden="true" />}
            >
              Add a phone
            </Button>
          )}
        </>
      }
      heading={
        view === "gather" ? (
          <h1 aria-live="polite">
            {connected.length} {connected.length === 1 ? "phone" : "phones"} joined
          </h1>
        ) : (
          <h1>
            {
              {
                picture: {
                  image: "Choose a picture",
                  live: "Go live",
                  video: "Choose a video",
                }[mode],
                playing: "Line up & connect",
                solved: "Solved!",
              }[view]
            }
          </h1>
        )
      }
      back={
        view === "gather" ? (
          <BackButton to="/" />
        ) : view === "picture" ? (
          <BackButton to="?" />
        ) : (
          <BackButton
            onClick={() => {
              client.reset();
            }}
          />
        )
      }
      actions={
        <>
          {view === "gather" && canStart && (
            <Button
              to="?step=picture"
              variant="primary"
              icon={<ImageIcon weight="bold" aria-hidden="true" />}
            >
              Choose a picture
            </Button>
          )}
          {view === "picture" && (
            <>
              <Button
                type="submit"
                form={startFormId}
                variant="primary"
                pending={starting}
                disabled={
                  (mode === "video" && admin.uploads.video === null) ||
                  (mode === "live" && publishing.status !== "live")
                }
                icon={<PlayIcon weight="bold" aria-hidden="true" />}
              >
                Start with {connected.length} phones
              </Button>
              <LiveStatus>{startMessage}</LiveStatus>
            </>
          )}
          {(view === "playing" || view === "solved") && state?.puzzle && (
            <form action={startAction} className={styles.restart}>
              <input
                type="hidden"
                name="image"
                value={
                  state.puzzle.image.kind === "sample"
                    ? state.puzzle.image.id
                    : state.puzzle.image.kind
                }
              />
              <Button
                type="submit"
                variant={view === "solved" ? "primary" : "secondary"}
                pending={starting}
                disabled={!canStart}
                icon={<ShuffleIcon weight="bold" aria-hidden="true" />}
              >
                {view === "solved" ? "Play again" : "Shuffle and restart"}
              </Button>
            </form>
          )}
        </>
      }
    >
      {view === "gather" && (
        <>
          <div className={styles.qr}>
            <QrCode value={joinUrl} label={`QR code for the join URL: ${joinUrl}`} />
          </div>
          <RoomCode roomId={roomId} />
          <div className={styles.joined}>
            <DeviceList
              tiles={connected}
              statusOf={(tile) => (tile.ready ? "" : "Reading the guide")}
              onRemove={(id) => {
                client.remove(id);
              }}
            />
          </div>
        </>
      )}

      {view === "picture" && (
        <>
          <nav aria-label="Mode" className={styles.modes}>
            <Link
              to="?step=picture"
              replace
              className={styles.mode}
              aria-current={mode === "image" ? "page" : undefined}
            >
              <ImageIcon weight="bold" aria-hidden="true" />
              Picture
            </Link>
            <Link
              to="?step=picture&mode=video"
              replace
              className={styles.mode}
              aria-current={mode === "video" ? "page" : undefined}
            >
              <FilmStripIcon weight="bold" aria-hidden="true" />
              Video
            </Link>
            <Link
              to="?step=picture&mode=live"
              replace
              className={styles.mode}
              aria-current={mode === "live" ? "page" : undefined}
            >
              <BroadcastIcon weight="bold" aria-hidden="true" />
              Live
            </Link>
          </nav>
          {mode === "live" && (
            <>
              <form
                key={`start-${mode}`}
                id={startFormId}
                action={startAction}
                className={styles.form}
              >
                <input type="hidden" name="image" value="live" />
                <p className={styles.note}>
                  Point this device&apos;s camera at what you want to show. Each phone plays its own
                  part of the picture.
                </p>
              </form>
              <LiveCamera publisher={publisher} publishing={publishing} />
            </>
          )}
          {mode !== "live" && (
            <form
              key={`start-${mode}`}
              id={startFormId}
              action={startAction}
              className={styles.form}
            >
              <fieldset className={styles.choices}>
                <legend>
                  <VisuallyHidden>{mode === "video" ? "Video" : "Picture"}</VisuallyHidden>
                </legend>
                {mode === "image" &&
                  SAMPLE_IMAGES.map((sample, i) => (
                    <label key={sample.id} className={styles.choice}>
                      <input
                        className={styles.choiceInput}
                        type="radio"
                        name="image"
                        value={sample.id}
                        defaultChecked={i === 0}
                      />
                      <img src={sample.thumb} alt="" className={styles.thumb} />
                      <span className={styles.choiceLabel}>{sample.label}</span>
                      <span className={styles.choiceCheck}>
                        <ClayBadge tone="primary" icon="check" size="small" />
                      </span>
                    </label>
                  ))}
                {mode === "image" && admin.uploads.image !== null && (
                  <label className={styles.choice}>
                    <input
                      className={styles.choiceInput}
                      type="radio"
                      name="image"
                      value="upload"
                    />
                    <img
                      src={mediaUrl(roomId, { kind: "upload", version: admin.uploads.image }) ?? ""}
                      alt=""
                      className={styles.thumb}
                    />
                    <span className={styles.choiceLabel}>Your upload</span>
                    <span className={styles.choiceCheck}>
                      <ClayBadge tone="primary" icon="check" size="small" />
                    </span>
                  </label>
                )}
                {mode === "video" && admin.uploads.video !== null && (
                  <label className={styles.choice}>
                    <input
                      className={styles.choiceInput}
                      type="radio"
                      name="image"
                      value="video"
                      defaultChecked
                    />
                    <video
                      src={mediaUrl(roomId, { kind: "video", version: admin.uploads.video }) ?? ""}
                      className={styles.thumb}
                      muted
                      loop
                      autoPlay
                      playsInline
                    />
                    <span className={styles.choiceLabel}>Your video</span>
                    <span className={styles.choiceCheck}>
                      <ClayBadge tone="primary" icon="check" size="small" />
                    </span>
                  </label>
                )}
              </fieldset>
              {mode === "video" && admin.uploads.video === null && (
                <p className={styles.note}>Upload a video to start.</p>
              )}
            </form>
          )}
          {mode !== "live" && (
            <Disclosure
              key={`upload-${mode}`}
              summary={mode === "video" ? "Upload a video" : "Use your own image"}
              icon={<UploadSimpleIcon weight="bold" aria-hidden="true" />}
              defaultOpen={mode === "video" && admin.uploads.video === null}
              panelClassName={styles.uploadPanel}
            >
              <form action={uploadAction} className={styles.form}>
                <label className={styles.field}>
                  {mode === "video" ? "Video to upload" : "Image to upload"}
                  <input
                    type="file"
                    name="file"
                    accept={mode === "video" ? "video/mp4,video/webm,video/quicktime" : "image/*"}
                    required
                  />
                </label>
                {mode === "video" && (
                  <p className={styles.note}>
                    Up to {PUZZLE_LIMITS.videoBytes / 1_000_000} MB. MP4 (H.264) plays on every
                    phone. It loops without sound.
                  </p>
                )}
                <Button
                  type="submit"
                  pending={uploading}
                  icon={<UploadSimpleIcon weight="bold" aria-hidden="true" />}
                >
                  Upload
                </Button>
                <LiveStatus>{uploadMessage}</LiveStatus>
              </form>
            </Disclosure>
          )}
        </>
      )}

      {(view === "playing" || view === "solved") && state?.puzzle && (
        <>
          {view === "solved" && <ClayBadge tone="success" icon="check" />}
          <LiveStatus className={styles.progress}>
            {view === "solved"
              ? solvedSeconds !== null &&
                `Time: ${Math.floor(solvedSeconds / 60)}m ${solvedSeconds % 60}s`
              : `${remaining} to go`}
          </LiveStatus>
          {state.puzzle.image.kind === "live" && (
            <LiveCamera publisher={publisher} publishing={publishing} />
          )}
          {view === "solved" ? (
            <div className={styles.solution}>
              <LayoutPreview
                placements={state.puzzle.placements}
                tiles={state.tiles}
                media={previewMedia}
              />
            </div>
          ) : (
            <label key={state.puzzle.startedAt} className={styles.solutionToggle}>
              <input
                type="checkbox"
                className={styles.solutionInput}
                aria-label="Show the solution"
              />
              <span className={styles.solutionCover}>
                <EyeIcon weight="bold" aria-hidden="true" />
                Reveal the solution
              </span>
              <span className={styles.solutionPreview}>
                <LayoutPreview
                  placements={state.puzzle.placements}
                  tiles={state.tiles}
                  media={previewMedia}
                />
              </span>
            </label>
          )}
          <DeviceList
            tiles={state.tiles}
            statusOf={(tile) =>
              placedIds.includes(tile.id)
                ? tile.connected
                  ? ""
                  : "Offline"
                : tile.ready
                  ? "Waiting"
                  : "Reading the guide"
            }
            onRemove={(id) => {
              client.remove(id);
            }}
          />
          <div id={addPhoneId} popover="auto" className={styles.addDialog}>
            <h2 className={styles.addTitle}>Add a phone</h2>
            <div className={styles.qr}>
              <QrCode value={joinUrl} label={`QR code for the join URL: ${joinUrl}`} />
            </div>
            <RoomCode roomId={roomId} surface="glass" />
            <Button
              className={styles.addClose}
              popoverTarget={addPhoneId}
              popoverTargetAction="hide"
              aria-label="Close"
            >
              <XIcon weight="bold" aria-hidden="true" />
            </Button>
          </div>
        </>
      )}
    </Screen>
  );
};
