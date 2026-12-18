import { useActionState, useSyncExternalStore } from "react";

import {
  EyeIcon,
  ImageIcon,
  QrCodeIcon,
  ShuffleIcon,
  UploadSimpleIcon,
} from "@phosphor-icons/react";
import { useSearchParams } from "react-router";
import { countGroups, PUZZLE_LIMITS } from "tiling-puzzle";

import { imageUrl, SAMPLE_IMAGES } from "#/pages/puzzle/model/images.ts";
import { DeviceList } from "#/pages/puzzle/ui/DeviceList/index.ts";
import { LayoutPreview } from "#/pages/puzzle/ui/LayoutPreview/index.ts";
import styles from "#/pages/puzzle/ui/PuzzleAdminPage/PuzzleAdminPage.module.css";
import {
  Button,
  ClayBadge,
  Disclosure,
  LinkButton,
  LiveStatus,
  Logo,
  QrCode,
  VisuallyHidden,
} from "#/shared/ui/index.ts";

import type { AdminClient } from "#/pages/puzzle/model/admin-client.ts";

type PuzzleAdminPageProps = {
  roomId: string;
  joinUrl: string;
  client: AdminClient;
};

export const PuzzleAdminPage = ({ roomId, joinUrl, client }: PuzzleAdminPageProps) => {
  const admin = useSyncExternalStore(client.subscribe, client.getSnapshot);
  const [searchParams] = useSearchParams();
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
    <main className={styles.root}>
      <header className={styles.header}>
        <p className={styles.brand}>
          <Logo />
        </p>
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
      </header>

      {view === "gather" && (
        <section className={styles.panel}>
          <h1 className={styles.title}>Scan to join</h1>
          <div className={styles.qr}>
            <QrCode value={joinUrl} label={`QR code for the join URL: ${joinUrl}`} />
          </div>
          <p className={styles.code}>
            Code <strong className={styles.codeValue}>{roomId}</strong>
          </p>
          <p className={styles.count}>
            <span className={styles.countNumber}>{connected.length}</span>
            {connected.length === 1 ? "phone" : "phones"} joined
          </p>
          <DeviceList
            tiles={connected}
            onRemove={(id) => {
              client.remove(id);
            }}
          />
          <div className={styles.next}>
            {canStart ? (
              <LinkButton to="?step=picture" variant="primary">
                <ImageIcon weight="bold" aria-hidden="true" />
                Choose a picture
              </LinkButton>
            ) : (
              <p className={styles.note}>Need {PUZZLE_LIMITS.minTiles} phones to continue.</p>
            )}
          </div>
        </section>
      )}

      {view === "picture" && (
        <section className={styles.panel}>
          <h1 className={styles.title}>Choose a picture</h1>
          <form action={startAction} className={styles.form}>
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
            <Button type="submit" variant="primary" pending={starting}>
              Start with {connected.length} phones
            </Button>
            <LiveStatus>{startMessage}</LiveStatus>
          </form>
          <div className={styles.secondary}>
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
                <Button type="submit" pending={uploading}>
                  Upload
                </Button>
                <LiveStatus>{uploadMessage}</LiveStatus>
              </form>
            </Disclosure>
            <LinkButton to="?">
              <QrCodeIcon weight="bold" aria-hidden="true" />
              Add a phone
            </LinkButton>
          </div>
        </section>
      )}

      {(view === "playing" || view === "solved") && state?.puzzle && (
        <section className={styles.panel}>
          {view === "solved" && <ClayBadge tone="success" icon="check" />}
          <h1 className={styles.title}>
            {view === "solved" ? "Solved!" : "Line them up and connect"}
          </h1>
          <LiveStatus className={styles.progress}>
            {view === "solved"
              ? solvedSeconds !== null &&
                `Time: ${Math.floor(solvedSeconds / 60)}m ${solvedSeconds % 60}s`
              : `${remaining} to go`}
          </LiveStatus>
          {view === "solved" ? (
            <LayoutPreview
              placements={state.puzzle.placements}
              tiles={state.tiles}
              imageUrl={imageUrl(roomId, state.puzzle.image)}
            />
          ) : (
            <Disclosure
              summary="Show the solution"
              icon={<EyeIcon weight="bold" aria-hidden="true" />}
              panelClassName={styles.uploadPanel}
            >
              <LayoutPreview
                placements={state.puzzle.placements}
                tiles={state.tiles}
                imageUrl={imageUrl(roomId, state.puzzle.image)}
              />
            </Disclosure>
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
          <Disclosure
            summary="Add a phone"
            icon={<QrCodeIcon weight="bold" aria-hidden="true" />}
            panelClassName={styles.addPanel}
          >
            <div className={styles.qr}>
              <QrCode value={joinUrl} label={`QR code for the join URL: ${joinUrl}`} />
            </div>
            <p className={styles.code}>
              Code <strong className={styles.codeValue}>{roomId}</strong>
            </p>
          </Disclosure>
          <form action={startAction} className={styles.secondary}>
            <input
              type="hidden"
              name="image"
              value={state.puzzle.image.kind === "sample" ? state.puzzle.image.id : "upload"}
            />
            <Button
              type="submit"
              variant={view === "solved" ? "primary" : "secondary"}
              pending={starting}
            >
              <ShuffleIcon weight="bold" aria-hidden="true" />
              {view === "solved" ? "Play again" : "Shuffle and restart"}
            </Button>
            <Button
              onClick={() => {
                client.reset();
              }}
            >
              <ImageIcon weight="bold" aria-hidden="true" />
              Change picture
            </Button>
          </form>
        </section>
      )}
    </main>
  );
};
