import { useId, useSyncExternalStore } from "react";

import { ArrowLeftIcon, QrCodeIcon } from "@phosphor-icons/react";
import { Form, Navigate } from "react-router";

import styles from "#/pages/puzzle/ui/PuzzleJoinPage/PuzzleJoinPage.module.css";
import { Button, Card, ClayBadge, LinkButton, LiveStatus } from "#/shared/ui/index.ts";

import type { JoinScanner } from "#/pages/puzzle/model/join.ts";

type PuzzleJoinPageProps = {
  scanner: JoinScanner;
  rejected: boolean;
};

export const PuzzleJoinPage = ({ scanner, rejected }: PuzzleJoinPageProps) => {
  const scan = useSyncExternalStore(scanner.subscribe, scanner.getSnapshot);
  const codeId = useId();
  const errorId = useId();

  return (
    <main className={styles.root}>
      {scan.roomId !== null && <Navigate to={`/puzzles/${scan.roomId}`} replace />}
      <Card as="section" className={styles.panel}>
        <h1 className={styles.title}>部屋に参加する</h1>
        <div className={styles.finder}>
          <video
            ref={scanner.attachVideo}
            className={styles.video}
            muted
            playsInline
            aria-label="QRコードを写すカメラの映像"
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
                QRコードを読み取る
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
              scanning: "QRコードを写してください",
              starting: "カメラを準備しています…",
              unavailable: "カメラを使えません",
            }[scan.camera]
          }
        </LiveStatus>
        <Form method="post" className={styles.form}>
          <label htmlFor={codeId} className={styles.label}>
            部屋のコード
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
            <Button type="submit">参加する</Button>
          </div>
          <p id={errorId} className={styles.error} role="alert">
            {rejected && "コードが正しくありません"}
          </p>
        </Form>
      </Card>
      <div className={styles.back}>
        <LinkButton to="/">
          <ArrowLeftIcon weight="bold" aria-hidden="true" />
          もどる
        </LinkButton>
      </div>
    </main>
  );
};
