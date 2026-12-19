import { useId } from "react";

import { ArrowSquareOutIcon, CompassIcon, XIcon } from "@phosphor-icons/react";

import { Button } from "#/shared/ui/index.ts";
import {
  externalBrowserHref,
  type InAppBrowser,
} from "#/widgets/open-in-browser/model/in-app-browser.ts";
import styles from "#/widgets/open-in-browser/ui/OpenInBrowserDialog/OpenInBrowserDialog.module.css";

type OpenInBrowserDialogProps = {
  browser: InAppBrowser;
  url: URL;
};

export const OpenInBrowserDialog = ({ browser, url }: OpenInBrowserDialogProps) => {
  const titleId = useId();
  const href = externalBrowserHref(browser, url);

  return (
    <dialog
      ref={(dialog) => {
        if (dialog && dialog.dataset.shown === undefined) {
          dialog.dataset.shown = "";
          dialog.showModal();
        }
      }}
      aria-labelledby={titleId}
      className={styles.dialog}
    >
      <h2 id={titleId} className={styles.title}>
        Open in your browser
      </h2>
      {href !== null && (
        <a className={styles.open} href={href}>
          {browser.os === "ios" && browser.app !== "line" ? (
            <CompassIcon weight="bold" aria-hidden="true" />
          ) : (
            <ArrowSquareOutIcon weight="bold" aria-hidden="true" />
          )}
          {browser.os === "ios" && browser.app !== "line" ? "Open in Safari" : "Open"}
        </a>
      )}
      <form method="dialog">
        <Button type="submit" className={styles.close} aria-label="Close">
          <XIcon weight="bold" aria-hidden="true" />
        </Button>
      </form>
      {browser.app === "x" && (
        <svg className={styles.pointer} viewBox="0 0 80 120" aria-hidden="true">
          <path
            className={styles.curl}
            pathLength={1}
            d="M70 6C60 30 20 30 22 52c2 20 34 18 30 0C48 36 16 60 12 110"
          />
          <path className={styles.head} d="M3 97l9 14 12-11" />
        </svg>
      )}
    </dialog>
  );
};
