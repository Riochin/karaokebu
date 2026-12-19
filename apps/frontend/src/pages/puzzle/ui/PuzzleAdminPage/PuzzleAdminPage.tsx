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
import { Link } from "react-router";
import { countGroups } from "tiling-puzzle";
import { PUZZLE_LIMITS } from "websocket-contract";

import { mediaUrl, SAMPLE_IMAGES, type MEDIA_MODES } from "#/pages/puzzle/model/media.ts";
import { DeviceList } from "#/pages/puzzle/ui/DeviceList/index.ts";
import { LayoutPreview } from "#/pages/puzzle/ui/LayoutPreview/index.ts";
import { LiveCamera } from "#/pages/puzzle/ui/LiveCamera/index.ts";
import styles from "#/pages/puzzle/ui/PuzzleAdminPage/PuzzleAdminPage.module.css";
import { RoomCode } from "#/pages/puzzle/ui/RoomCode/index.ts";
import { UploadErrorDialog } from "#/pages/puzzle/ui/UploadErrorDialog/index.ts";
import {
  BackButton,
  Button,
  ClayBadge,
  Disclosure,
  LiveStatus,
  QrCode,
  Screen,
  Spinner,
  VisuallyHidden,
} from "#/shared/ui/index.ts";

import type { PublishController } from "#/features/publish-stream/index.ts";
import type { AdminClient } from "#/pages/puzzle/model/admin-client.ts";

type PuzzleAdminPageProps = {
  roomId: string;
  joinUrl: string;
  client: AdminClient;
  publisher: PublishController;
  step: "gather" | "choose" | (typeof MEDIA_MODES)[number];
};

export const PuzzleAdminPage = ({
  roomId,
  joinUrl,
  client,
  publisher,
  step,
}: PuzzleAdminPageProps) => {
  const admin = useDeferredValue(useSyncExternalStore(client.subscribe, client.getSnapshot));
  const publishing = useSyncExternalStore(publisher.subscribe, publisher.getSnapshot);
  const mode = step === "video" || step === "live" ? step : "picture";
  const adminPath = `/puzzles/${roomId}/admin`;
  const startFormId = useId();
  const addPhoneId = useId();
  const [upload, uploadAction, uploading] = useActionState(
    async (_previous: { at: number; message: string }, form: FormData) => ({
      at: Date.now(),
      message: await client.upload(mode === "video" ? "video" : "image", form),
    }),
    { at: 0, message: "" },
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
      ? step === "gather" || !canStart
        ? "gather"
        : step === "choose"
          ? "choose"
          : "picture"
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
    <>
      <Screen
        step={view === "picture" ? mode : view}
        fit={view !== "picture" && view !== "choose"}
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
                  choose: "Choose what to show",
                  picture: {
                    live: "Go live",
                    picture: "Choose a picture",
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
            <BackButton to={`${adminPath}/media`} />
          ) : view === "choose" ? (
            <BackButton to={adminPath} />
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
                to={`${adminPath}/media`}
                variant="primary"
                icon={<ImageIcon weight="bold" aria-hidden="true" />}
              >
                Choose what to show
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

        {view === "choose" && (
          <nav aria-label="What to show" className={styles.kinds}>
            {[
              {
                icon: <ImageIcon weight="duotone" aria-hidden="true" />,
                label: "Picture",
                to: "picture",
              },
              {
                icon: <FilmStripIcon weight="duotone" aria-hidden="true" />,
                label: "Video",
                to: "video",
              },
              {
                icon: <BroadcastIcon weight="duotone" aria-hidden="true" />,
                label: "Live",
                to: "live",
              },
            ].map((kind) => (
              <Link
                key={kind.to}
                to={`${adminPath}/media/${kind.to}`}
                prefetch="intent"
                className={styles.kind}
                onClick={() => {
                  document.documentElement.dataset.direction = "forward";
                }}
              >
                <span className={styles.kindIcon}>{kind.icon}</span>
                {kind.label}
              </Link>
            ))}
          </nav>
        )}

        {view === "picture" && mode === "live" && (
          <>
            <form id={startFormId} action={startAction} hidden>
              <input type="hidden" name="image" value="live" />
            </form>
            <LiveCamera publisher={publisher} publishing={publishing} />
          </>
        )}

        {view === "picture" && mode === "video" && (
          <>
            <form id={startFormId} action={startAction} hidden>
              <input type="hidden" name="image" value="video" />
            </form>
            {admin.uploads.video !== null && (
              <video
                src={mediaUrl(roomId, { kind: "video", version: admin.uploads.video }) ?? ""}
                className={styles.videoPreview}
                aria-label="Your video"
                muted
                loop
                autoPlay
                playsInline
              />
            )}
            <form action={uploadAction} className={styles.videoUpload}>
              <label
                className={admin.uploads.video === null ? styles.videoTile : styles.videoReplace}
                aria-busy={uploading}
              >
                <input
                  className={styles.choiceInput}
                  type="file"
                  name="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  onChange={(event) => {
                    event.currentTarget.form?.requestSubmit();
                  }}
                />
                {admin.uploads.video === null ? (
                  <>
                    {uploading ? (
                      <Spinner size="large" />
                    ) : (
                      <FilmStripIcon weight="duotone" aria-hidden="true" />
                    )}
                    <span className={styles.videoTileLabel}>
                      {uploading ? "Uploading…" : "Choose a video"}
                    </span>
                  </>
                ) : (
                  <>
                    <UploadSimpleIcon weight="bold" aria-hidden="true" />
                    {uploading ? "Uploading…" : "Use another video"}
                  </>
                )}
              </label>
            </form>
          </>
        )}

        {view === "picture" && mode === "picture" && (
          <>
            <form id={startFormId} action={startAction} className={styles.form}>
              <fieldset className={styles.choices}>
                <legend>
                  <VisuallyHidden>Picture</VisuallyHidden>
                </legend>
                {SAMPLE_IMAGES.map((sample, i) => (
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
                {admin.uploads.image !== null && (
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
              </fieldset>
            </form>
            <Disclosure
              summary="Use your own image"
              icon={<UploadSimpleIcon weight="bold" aria-hidden="true" />}
              panelClassName={styles.uploadPanel}
            >
              <form action={uploadAction} className={styles.form}>
                <label className={styles.field}>
                  Image to upload
                  <input type="file" name="file" accept="image/*" required />
                </label>
                <Button
                  type="submit"
                  pending={uploading}
                  icon={<UploadSimpleIcon weight="bold" aria-hidden="true" />}
                >
                  Upload
                </Button>
              </form>
            </Disclosure>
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
                  aria-label="Show the answer"
                />
                <span className={styles.solutionCover}>
                  <EyeIcon weight="bold" aria-hidden="true" />
                  Reveal the answer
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
      {upload.message !== "" && (
        <UploadErrorDialog
          key={upload.at}
          kind={mode === "video" ? "video" : "image"}
          message={upload.message}
          uploadAction={uploadAction}
        />
      )}
    </>
  );
};
