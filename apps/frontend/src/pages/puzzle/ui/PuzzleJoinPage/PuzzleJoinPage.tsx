import { useId, useSyncExternalStore } from "react";

import { QrCodeIcon, SignInIcon } from "@phosphor-icons/react";
import { Form, Navigate, useNavigation } from "react-router";

import styles from "#/pages/puzzle/ui/PuzzleJoinPage/PuzzleJoinPage.module.css";
import { BackButton, Button, ClayBadge, LiveStatus, Screen } from "#/shared/ui/index.ts";

import type { JoinScanner } from "#/pages/puzzle/model/join.ts";

type PuzzleJoinPageProps = {
  scanner: JoinScanner;
  rejected: boolean;
};

export const PuzzleJoinPage = ({ scanner, rejected }: PuzzleJoinPageProps) => {
  const scan = useSyncExternalStore(scanner.subscribe, scanner.getSnapshot);
  const codeId = useId();
  const formId = useId();
  const errorId = useId();
  const navigation = useNavigation();

  return (
    <>
      {scan.roomId !== null && <Navigate to={`/puzzles/${scan.roomId}`} replace />}
      <Screen
        heading={<h1>Join a room</h1>}
        back={<BackButton to="/" />}
        actions={
          <Button
            type="submit"
            form={formId}
            variant="primary"
            pending={navigation.state !== "idle"}
            icon={<SignInIcon weight="bold" aria-hidden="true" />}
          >
            Join
          </Button>
        }
      >
        <div className={styles.finder}>
          <video
            ref={scanner.attachVideo}
            className={styles.video}
            muted
            playsInline
            aria-label="Camera view for scanning the QR code"
          />
          {scan.camera === "idle" && (
            <div className={styles.finderAction}>
              <Button
                variant="primary"
                icon={<QrCodeIcon weight="bold" aria-hidden="true" />}
                onClick={() => {
                  scanner.start();
                }}
              >
                Scan QR code
              </Button>
            </div>
          )}
          {scan.camera === "starting" && (
            <div className={styles.finderAction}>
              <ClayBadge tone="waiting" icon="dots" />
            </div>
          )}
          {scan.camera === "unavailable" && (
            <div className={styles.finderAction}>
              <ClayBadge tone="danger" icon="cross" />
            </div>
          )}
        </div>
        <LiveStatus className={styles.hint}>
          {
            {
              idle: "",
              scanning: "Point the camera at the QR code",
              starting: "Starting the camera…",
              unavailable: "Camera unavailable",
            }[scan.camera]
          }
        </LiveStatus>
        <Form
          id={formId}
          method="post"
          className={styles.form}
          onSubmit={() => {
            document.documentElement.dataset.direction = "forward";
          }}
        >
          <label htmlFor={codeId} className={styles.label}>
            or, enter Room Code
          </label>
          <div className={styles.code}>
            <span className={styles.slot} aria-hidden="true" />
            <span className={styles.slot} aria-hidden="true" />
            <span className={styles.slot} aria-hidden="true" />
            <span className={styles.slot} aria-hidden="true" />
            <input
              id={codeId}
              className={styles.input}
              name="code"
              required
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="go"
              aria-invalid={rejected}
              aria-describedby={errorId}
              onInput={(event) => {
                event.currentTarget.value = event.currentTarget.value
                  .replaceAll(/[^a-z]/gi, "")
                  .slice(0, 4);
              }}
            />
          </div>
          <p id={errorId} className={styles.error} role="alert">
            {rejected && "That code isn't valid"}
          </p>
        </Form>
      </Screen>
    </>
  );
};
