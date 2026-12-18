import { useActionState, useId, useDeferredValue, useSyncExternalStore } from "react";

import {
  EyeIcon,
  ImageIcon,
  PlayIcon,
  QrCodeIcon,
  ShuffleIcon,
  UploadSimpleIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useSearchParams } from "react-router";
import { countGroups, PUZZLE_LIMITS } from "tiling-puzzle";

import { imageUrl, SAMPLE_IMAGES } from "#/pages/puzzle/model/images.ts";
import { DeviceList } from "#/pages/puzzle/ui/DeviceList/index.ts";
import { LayoutPreview } from "#/pages/puzzle/ui/LayoutPreview/index.ts";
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

import type { AdminClient } from "#/pages/puzzle/model/admin-client.ts";

type PuzzleAdminPageProps = {
  roomId: string;
  joinUrl: string;
  client: AdminClient;
};

export const PuzzleAdminPage = ({ roomId, joinUrl, client }: PuzzleAdminPageProps) => {
  const admin = useDeferredValue(useSyncExternalStore(client.subscribe, client.getSnapshot));
  const [searchParams] = useSearchParams();
  const startFormId = useId();
  const addPhoneId = useId();
  const [uploadMessage, uploadAction, uploading] = useActionState(
    async (_previous: string, form: FormData) => {
      const message = await client.upload(form);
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
    connected.length <= PUZZLE_LIMITS.maxTiles;
  const view =
    phase === "lobby"
      ? searchParams.get("step") === "picture" && canStart
        ? "picture"
        : "gather"
      : phase;
  const placedIds = state?.puzzle?.placements.map((p) => p.id) ?? [];
  const remaining = countGroups(placedIds, state?.links ?? []) - 1;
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
                picture: "Choose a picture",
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
                value={state.puzzle.image.kind === "sample" ? state.puzzle.image.id : "upload"}
              />
              <Button
                type="submit"
                variant={view === "solved" ? "primary" : "secondary"}
                pending={starting}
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
          <DeviceList
            tiles={connected}
            onRemove={(id) => {
              client.remove(id);
            }}
          />
        </>
      )}

      {view === "picture" && (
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
                  <input className={styles.choiceInput} type="radio" name="image" value="upload" />
                  <img
                    src={imageUrl(roomId, { kind: "upload", version: admin.uploadVersion })}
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
              <LiveStatus>{uploadMessage}</LiveStatus>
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
          {view === "solved" ? (
            <div className={styles.solution}>
              <LayoutPreview
                placements={state.puzzle.placements}
                tiles={state.tiles}
                imageUrl={imageUrl(roomId, state.puzzle.image)}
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
                  imageUrl={imageUrl(roomId, state.puzzle.image)}
                />
              </span>
            </label>
          )}
          <DeviceList
            tiles={state.tiles}
            statusOf={(tile) =>
              placedIds.includes(tile.id) ? (tile.connected ? "" : "Offline") : "Waiting"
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
