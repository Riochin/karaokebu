import { useId, useSyncExternalStore } from "react";

import { ArrowLeftIcon, QrCodeIcon } from "@phosphor-icons/react";
import { Form, Navigate, useNavigation } from "react-router";

import styles from "#/pages/puzzle/ui/PuzzleJoinPage/PuzzleJoinPage.module.css";
import { Button, ClayBadge, LinkButton, LiveStatus } from "#/shared/ui/index.ts";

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
    <main className={styles.root}>
      {scan.roomId !== null && <Navigate to={`/puzzles/${scan.roomId}`} replace />}
      <section className={styles.panel}>
        <h1 className={styles.title}>Join a room</h1>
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
        <LiveStatus className={styles.status}>
          {
            {
              idle: "",
              scanning: "Point the camera at the QR code",
              starting: "Starting the camera…",
              unavailable: "Camera unavailable",
            }[scan.camera]
          }
        </LiveStatus>
        <Form method="post" className={styles.form}>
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
      </section>
      <div className={styles.back}>
        <LinkButton to="/">
          <ArrowLeftIcon weight="bold" aria-hidden="true" />
          Back
        </LinkButton>
      </div>
    </main>
  );
};
