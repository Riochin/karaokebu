import { useDeferredValue, useId, useSyncExternalStore } from "react";

import { ArrowsOutIcon, CheckIcon, QuestionIcon, XIcon } from "@phosphor-icons/react";
import { PUZZLE_LIMITS } from "websocket-contract";

import { CARD_SHORT_SIDE_MM } from "#/pages/puzzle-tile/model/device-catalog.ts";
import { CardCalibration } from "#/pages/puzzle-tile/ui/CardCalibration/index.ts";
import { HowToPlay } from "#/pages/puzzle-tile/ui/HowToPlay/index.ts";
import styles from "#/pages/puzzle-tile/ui/PuzzleTilePage/PuzzleTilePage.module.css";
import { APP_NAME } from "#/shared/config/index.ts";
import {
  BackButton,
  Button,
  ClayBadge,
  LiveStatus,
  Screen,
  Spinner,
  VisuallyHidden,
} from "#/shared/ui/index.ts";

import type { TileClient } from "#/pages/puzzle-tile/model/tile-client.ts";

type PuzzleTilePageProps = {
  roomId: string;
  client: TileClient;
};

export const PuzzleTilePage = ({ roomId, client }: PuzzleTilePageProps) => {
  const tile = useDeferredValue(useSyncExternalStore(client.subscribe, client.getSnapshot));
  const calibrationFormId = useId();
  const helpId = useId();
  const helpTitleId = useId();
  const fullscreenTitleId = useId();
  const guidePhones = (tile.state?.tiles.length ?? 0) >= 3 ? 3 : 2;
  const phase = tile.state?.phase ?? "lobby";
  const self = tile.state?.puzzle?.placements.find((p) => p.id === client.deviceId);
  const judgement = tile.state?.judgement;
  const ownResult = judgement?.results.findLast((r) =>
    r.strokes.some((stroke) => stroke.deviceId === client.deviceId),
  );
  const full = (tile.state?.puzzle?.placements.length ?? 0) >= PUZZLE_LIMITS.maxTiles;
  const step =
    tile.status === "open"
      ? tile.fullscreen === "off"
        ? "fullscreen"
        : tile.detection.size.sizeSource === "estimate"
          ? "calibrate"
          : tile.guided
            ? "ready"
            : "guide"
      : "connecting";

  return (
    <>
      {phase === "lobby" || !self ? (
        <Screen
          step={step}
          back={<BackButton to="/puzzles/join" />}
          heading={
            <>
              <VisuallyHidden as="h1">
                {APP_NAME} room {roomId}
              </VisuallyHidden>
              <LiveStatus>
                {
                  {
                    calibrate: "Adjust to your student ID",
                    connecting: {
                      connecting: "Joining the room…",
                      open: "",
                      reconnecting: "Reconnecting…",
                      rejected: "Couldn't join the room",
                      replaced: "Open in another tab",
                    }[tile.status],
                    fullscreen: "Go full screen to start",
                    guide: "Match up, then pinch",
                    ready:
                      phase === "lobby"
                        ? "You're ready!"
                        : full
                          ? "The room is full"
                          : "Joining the room…",
                  }[step]
                }
              </LiveStatus>
            </>
          }
          actions={
            step === "fullscreen" ? (
              <Button
                variant="primary"
                icon={<ArrowsOutIcon weight="bold" aria-hidden="true" />}
                onClick={() => {
                  client.enterFullscreen();
                }}
              >
                Go full screen
              </Button>
            ) : step === "calibrate" ? (
              <Button
                type="submit"
                form={calibrationFormId}
                variant="primary"
                icon={<CheckIcon weight="bold" aria-hidden="true" />}
              >
                Done
              </Button>
            ) : (
              step === "guide" && (
                <Button
                  variant="primary"
                  icon={<CheckIcon weight="bold" aria-hidden="true" />}
                  onClick={() => {
                    client.finishGuide();
                  }}
                >
                  Got it!
                </Button>
              )
            )
          }
        >
          {step === "guide" && <HowToPlay phones={guidePhones} />}
          {step !== "calibrate" && step !== "guide" && (
            <ClayBadge
              tone={
                step === "ready"
                  ? phase === "lobby"
                    ? "success"
                    : "waiting"
                  : step === "connecting"
                    ? "waiting"
                    : "primary"
              }
              icon={
                step === "ready"
                  ? phase === "lobby"
                    ? "check"
                    : "dots"
                  : step === "connecting"
                    ? "dots"
                    : "expand"
              }
            />
          )}
          {tile.status === "rejected" && (
            <p className={styles.note}>The room is full, or you were removed.</p>
          )}
          {step === "calibrate" && (
            <CardCalibration
              formId={calibrationFormId}
              initialWidthPx={CARD_SHORT_SIDE_MM / tile.detection.size.mmPerPx}
              onConfirm={(widthPx) => {
                client.calibrateWithCard(widthPx);
              }}
            />
          )}
          {step === "ready" &&
            phase === "lobby" &&
            tile.fullscreen === "unsupported" &&
            tile.detection.platform === "iPhone" && (
              <p className={styles.note}>
                To play full screen, tap Share, choose “Add to Home Screen”, then open it from
                there.
              </p>
            )}
        </Screen>
      ) : (
        <main
          className={
            tile.fullscreen === "standalone" ? `${styles.root} ${styles.standalone}` : styles.root
          }
        >
          <VisuallyHidden as="h1">
            {APP_NAME} room {roomId}
          </VisuallyHidden>
          <canvas
            ref={client.attachCanvas}
            className={styles.canvas}
            aria-label="Your part of the picture"
            onPointerDown={(event) => {
              client.trackPointer("down", event.clientX, event.clientY);
            }}
            onPointerMove={(event) => {
              client.trackPointer("move", event.clientX, event.clientY);
            }}
            onPointerUp={(event) => {
              client.trackPointer("up", event.clientX, event.clientY);
            }}
            onPointerCancel={(event) => {
              client.trackPointer("cancel", event.clientX, event.clientY);
            }}
            onPointerLeave={(event) => {
              client.trackPointer("up", event.clientX, event.clientY);
            }}
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={fullscreenTitleId}
            className={styles.fullscreenDialog}
            data-open={tile.fullscreen === "off" ? "" : undefined}
          >
            <div className={styles.fullscreenBody}>
              <h2 id={fullscreenTitleId} className={styles.dialogTitle}>
                Go full screen
                <br />
                to keep playing
              </h2>
              <ClayBadge tone="primary" icon="expand" />
            </div>
            <Button
              ref={(button) => {
                if (tile.fullscreen === "off") {
                  button?.focus();
                }
              }}
              variant="primary"
              className={styles.fullscreenAction}
              icon={<ArrowsOutIcon weight="bold" aria-hidden="true" />}
              onClick={() => {
                client.enterFullscreen();
              }}
            >
              Go full screen
            </Button>
          </div>

          {phase === "playing" && judgement && ownResult && (
            <div key={judgement.at} className={styles.result}>
              <ClayBadge
                tone={ownResult.outcome === "linked" ? "success" : "danger"}
                icon={ownResult.outcome === "linked" ? "check" : "cross"}
                size="large"
              />
            </div>
          )}

          {phase === "solved" && (
            <div
              className={styles.cleared}
              style={{ rotate: `${-(tile.screenAngle + self.rotation)}deg` }}
            >
              <ClayBadge tone="success" icon="check" size="large" />
              <p className={styles.clearedText}>Solved!</p>
            </div>
          )}

          {phase === "playing" && tile.status === "open" && tile.mediaStatus === "loading" && (
            <div
              className={styles.buffering}
              style={{ rotate: `${-(tile.screenAngle + self.rotation)}deg` }}
            >
              <span className={styles.bufferingBadge}>
                {tile.mediaCountdown === null ? (
                  <Spinner size="large" />
                ) : (
                  <span key={tile.mediaCountdown} className={styles.countdown}>
                    {tile.mediaCountdown}
                  </span>
                )}
              </span>
              <LiveStatus className={styles.bufferingText}>
                {tile.state?.puzzle?.image.kind === "live"
                  ? "Starting the video…"
                  : "Loading the picture…"}
              </LiveStatus>
            </div>
          )}

          {(tile.status !== "open" || tile.mediaStatus === "error") && (
            <p className={styles.notice}>
              {tile.status === "open"
                ? "Couldn't load the picture or video"
                : {
                    connecting: "Reconnecting…",
                    reconnecting: "Reconnecting…",
                    rejected: "Couldn't join the room",
                    replaced: "Open in another tab",
                  }[tile.status]}
            </p>
          )}

          {phase === "playing" &&
            tile.status === "open" &&
            tile.mediaStatus !== "error" &&
            tile.helpOffered && (
              <div className={styles.help} inert={tile.fullscreen === "off"}>
                <button type="button" className={styles.helpOpen} popoverTarget={helpId}>
                  <QuestionIcon weight="bold" aria-hidden="true" />
                  Need to know how to play?
                </button>
                <button
                  type="button"
                  className={styles.helpHide}
                  aria-label="Hide"
                  onClick={() => {
                    client.dismissHelp();
                  }}
                >
                  <XIcon weight="bold" aria-hidden="true" />
                </button>
              </div>
            )}

          <div
            id={helpId}
            popover="auto"
            role="dialog"
            aria-labelledby={helpTitleId}
            className={styles.helpDialog}
          >
            <h2 id={helpTitleId} className={styles.dialogTitle}>
              Match up, then pinch
            </h2>
            <HowToPlay phones={guidePhones} />
            <Button
              className={styles.helpClose}
              popoverTarget={helpId}
              popoverTargetAction="hide"
              aria-label="Close"
            >
              <XIcon weight="bold" aria-hidden="true" />
            </Button>
          </div>
        </main>
      )}
      <LiveStatus className={styles.announcer}>
        <VisuallyHidden>
          {phase === "playing" &&
            judgement &&
            ownResult &&
            {
              alone: "The other phone's touch wasn't detected",
              apart: "Those two phones aren't neighbors",
              flipped: "A phone is facing the wrong way",
              linked: `Connected. ${judgement.remaining} to go`,
              shifted: "Pinch at the same spot on both phones",
            }[ownResult.outcome]}
          {phase === "solved" && "Puzzle solved"}
        </VisuallyHidden>
      </LiveStatus>
    </>
  );
};
