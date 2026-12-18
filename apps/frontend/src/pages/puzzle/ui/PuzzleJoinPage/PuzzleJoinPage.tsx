import { useId, useSyncExternalStore } from "react";

import { QrCodeIcon } from "@phosphor-icons/react";
import { Form, Link, Navigate, useNavigation } from "react-router";

import styles from "#/pages/puzzle/ui/PuzzleJoinPage/PuzzleJoinPage.module.css";
import { Button, ClayBadge, LiveStatus, Screen } from "#/shared/ui/index.ts";

import type { JoinScanner } from "#/pages/puzzle/model/join.ts";

type PuzzleJoinPageProps = {
  scanner: JoinScanner;
  rejected: boolean;
};

export const PuzzleJoinPage = ({ scanner, rejected }: PuzzleJoinPageProps) => {
  const scan = useSyncExternalStore(scanner.subscribe, scanner.getSnapshot);
  const codeId = useId();
  const errorId = useId();
  const navigation = useNavigation();

  return (
    <>
      {scan.roomId !== null && <Navigate to={`/puzzles/${scan.roomId}`} replace />}
      <Screen
        heading={<h1>Join a room</h1>}
        actions={
          <>
            <Form
              method="post"
              className={styles.form}
              onSubmit={() => {
                document.documentElement.dataset.direction = "forward";
              }}
            >
              <label htmlFor={codeId} className={styles.label}>
                Room code
              </label>
              <div className={styles.field}>
                <input
                  id={codeId}
                  className={styles.input}
                  name="code"
                  required
                  maxLength={40}
                  autoCapitalize="none"
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  aria-invalid={rejected}
                  aria-describedby={errorId}
                />
                <Button type="submit" pending={navigation.state !== "idle"}>
                  Join
                </Button>
              </div>
              <p id={errorId} className={styles.error} role="alert">
                {rejected && "That code isn't valid"}
              </p>
            </Form>
            <Link
              to="/"
              className={styles.back}
              onClick={() => {
                document.documentElement.dataset.direction = "back";
              }}
            >
              Back
            </Link>
          </>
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
                onClick={() => {
                  scanner.start();
                }}
              >
                <QrCodeIcon weight="bold" aria-hidden="true" />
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
        <LiveStatus>
          {
            {
              idle: "",
              scanning: "Point the camera at the QR code",
              starting: "Starting the camera…",
              unavailable: "Camera unavailable",
            }[scan.camera]
          }
        </LiveStatus>
      </Screen>
    </>
  );
};
