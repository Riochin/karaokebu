import { useActionState, useId, useDeferredValue, useSyncExternalStore } from "react";

import {
  BroadcastIcon,
  EyeIcon,
  EyeSlashIcon,
  FilmStripIcon,
  ImageIcon,
  PlayIcon,
  QrCodeIcon,
  QuestionIcon,
  ShuffleIcon,
  UploadSimpleIcon,
  XIcon,
} from "@phosphor-icons/react";
import { Link } from "react-router";
import { PUZZLE_LIMITS } from "websocket-contract";

import { mediaUrl, SAMPLE_IMAGES } from "#/entities/puzzle/index.ts";
import { DeviceList } from "#/pages/puzzle-admin/ui/DeviceList/index.ts";
import { LayoutPreview } from "#/pages/puzzle-admin/ui/LayoutPreview/index.ts";
import { LiveSource } from "#/pages/puzzle-admin/ui/LiveSource/index.ts";
import styles from "#/pages/puzzle-admin/ui/PuzzleAdminPage/PuzzleAdminPage.module.css";
import { RoomCode } from "#/pages/puzzle-admin/ui/RoomCode/index.ts";
import { UploadErrorDialog } from "#/pages/puzzle-admin/ui/UploadErrorDialog/index.ts";
import motion from "#/shared/styles/icon-motion.module.css";
import {
  BackButton,
  Button,
  ClayBadge,
  Disclosure,
  LiveStatus,
  QrCode,
  RollingNumber,
  Screen,
  VisuallyHidden,
} from "#/shared/ui/index.ts";
import { HowToPlay } from "#/widgets/how-to-play/index.ts";

import type { AdminClient, MEDIA_MODES } from "#/pages/puzzle-admin/model/admin-client.ts";
import type { PublishController } from "#/pages/puzzle-admin/model/publish-controller.ts";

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
  const streaming = publishing.plan === null || publishing.relayUrl !== null;
  const mode = streaming && (step === "video" || step === "live") ? step : "picture";
  const adminPath = `/puzzles/${roomId}/admin`;
  const startFormId = useId();
  const addPhoneId = useId();
  const helpId = useId();
  const helpTitleId = useId();
  const [upload, uploadAction, uploading] = useActionState(
    async (_previous: { at: number; message: string }, form: FormData) => ({
      at: Date.now(),
      message: await client.upload(form),
    }),
    { at: 0, message: "" },
  );
  const [startMessage, startAction, starting] = useActionState(
    async (_previous: string, form: FormData) => {
      const message = await client.start(form, publishing.source);
      return message;
    },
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
        : step === "choose" && streaming
          ? "choose"
          : "picture"
      : phase;
  const placedIds = state?.puzzle?.placements.map((p) => p.id) ?? [];
  const previewUrl = state?.puzzle ? mediaUrl(roomId, state.puzzle.image) : null;
  const solvedSeconds =
    state?.puzzle && state.solvedAt !== null
      ? Math.max(Math.round((state.solvedAt - state.puzzle.startedAt) / 1000), 0)
      : null;

  return (
    <>
      <Screen
        step={view === "picture" ? mode : view}
        fit={
          view === "gather" ||
          ((view === "playing" || view === "solved") && state?.puzzle?.image.kind !== "live")
        }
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
            <div className={styles.headerActions}>
              {(view === "playing" || view === "solved") && (
                <Button
                  className={styles.addCompact}
                  popoverTarget={addPhoneId}
                  icon={<QrCodeIcon className={motion.pop} weight="bold" aria-hidden="true" />}
                >
                  Add a phone
                </Button>
              )}
              <Button className={styles.helpOpen} popoverTarget={helpId} aria-label="How to play">
                <QuestionIcon className={motion.wiggle} weight="bold" aria-hidden="true" />
              </Button>
            </div>
          </>
        }
        heading={
          view === "gather" ? (
            <h1 aria-live="polite" aria-atomic="true">
              <RollingNumber value={connected.length} />{" "}
              {connected.length === 1 ? "phone" : "phones"} joined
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
            <BackButton to={streaming ? `${adminPath}/media` : adminPath} />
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
                icon={<ImageIcon className={motion.wiggle} weight="bold" aria-hidden="true" />}
              >
                {streaming ? "Choose what to show" : "Choose a picture"}
              </Button>
            )}
            {view === "picture" && (
              <>
                <Button
                  type="submit"
                  form={startFormId}
                  variant="primary"
                  pending={starting}
                  disabled={mode !== "picture" && publishing.status !== "live"}
                  icon={<PlayIcon className={motion.nudgeRight} weight="bold" aria-hidden="true" />}
                >
                  <span>
                    Start with <RollingNumber value={connected.length} /> phones
                  </span>
                </Button>
                <LiveStatus className={styles.startStatus}>{startMessage}</LiveStatus>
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
                  icon={<ShuffleIcon className={motion.wiggle} weight="bold" aria-hidden="true" />}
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
            <div className={connected.length > 0 ? styles.joinedFilled : styles.joined}>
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
                icon: (
                  <ImageIcon
                    className={`${motion.duotone} ${motion.wiggle}`}
                    weight="duotone"
                    aria-hidden="true"
                  />
                ),
                label: "Picture",
                to: "picture",
              },
              {
                icon: (
                  <FilmStripIcon
                    className={`${motion.duotone} ${motion.nudgeRight}`}
                    weight="duotone"
                    aria-hidden="true"
                  />
                ),
                label: "Video",
                to: "video",
              },
              {
                icon: (
                  <BroadcastIcon
                    className={`${motion.duotone} ${motion.pop}`}
                    weight="duotone"
                    aria-hidden="true"
                  />
                ),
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

        {view === "picture" && mode !== "picture" && (
          <>
            <form key={`start-${mode}`} id={startFormId} action={startAction} hidden>
              <input type="hidden" name="image" value="live" />
            </form>
            <LiveSource
              key={mode}
              publisher={publisher}
              publishing={publishing}
              source={mode === "video" ? "file" : "camera"}
            />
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
                {admin.uploadVersion !== null && (
                  <label className={styles.choice}>
                    <input
                      className={styles.choiceInput}
                      type="radio"
                      name="image"
                      value="upload"
                    />
                    <img
                      src={mediaUrl(roomId, { kind: "upload", version: admin.uploadVersion }) ?? ""}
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
              icon={<UploadSimpleIcon className={motion.lift} weight="bold" aria-hidden="true" />}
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
                  icon={
                    <UploadSimpleIcon className={motion.lift} weight="bold" aria-hidden="true" />
                  }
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
            {view === "solved" && solvedSeconds !== null && (
              <p className={styles.progress}>
                Time: {Math.floor(solvedSeconds / 60)}m {solvedSeconds % 60}s
              </p>
            )}
            {state.puzzle.image.kind === "live" && (
              <LiveSource
                key={state.puzzle.startedAt}
                crops={view === "solved" ? "shown" : "toggle"}
                publisher={publisher}
                publishing={publishing}
                source={publishing.kind ?? (step === "video" ? "file" : "camera")}
              />
            )}
            {state.puzzle.image.kind === "live" ? null : view === "solved" ? (
              <div className={styles.solution}>
                <LayoutPreview
                  placements={state.puzzle.placements}
                  tiles={state.tiles}
                  imageUrl={previewUrl}
                />
              </div>
            ) : (
              <div key={state.puzzle.startedAt} className={styles.solutionReveal}>
                <span className={styles.solutionPreview}>
                  <LayoutPreview
                    placements={state.puzzle.placements}
                    tiles={state.tiles}
                    imageUrl={previewUrl}
                  />
                </span>
                <label className={styles.reveal}>
                  <input
                    type="checkbox"
                    className={styles.solutionInput}
                    aria-label="Show the answer"
                  />
                  <EyeIcon
                    className={`${styles.revealShow} ${motion.blink}`}
                    weight="bold"
                    aria-hidden="true"
                  />
                  <EyeSlashIcon
                    className={`${styles.revealHide} ${motion.blink}`}
                    weight="bold"
                    aria-hidden="true"
                  />
                  <span className={styles.revealShow}>Reveal the answer</span>
                </label>
              </div>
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
                <XIcon className={motion.turn} weight="bold" aria-hidden="true" />
              </Button>
            </div>
          </>
        )}
      </Screen>
      <div
        id={helpId}
        popover="auto"
        role="dialog"
        aria-labelledby={helpTitleId}
        className={styles.addDialog}
      >
        <h2 id={helpTitleId} className={styles.addTitle}>
          Match up, then pinch
        </h2>
        <HowToPlay />
        <Button
          className={styles.addClose}
          popoverTarget={helpId}
          popoverTargetAction="hide"
          aria-label="Close"
        >
          <XIcon className={motion.turn} weight="bold" aria-hidden="true" />
        </Button>
      </div>
      {upload.message !== "" && (
        <UploadErrorDialog
          key={upload.at}
          kind="image"
          message={upload.message}
          uploadAction={uploadAction}
        />
      )}
    </>
  );
};
