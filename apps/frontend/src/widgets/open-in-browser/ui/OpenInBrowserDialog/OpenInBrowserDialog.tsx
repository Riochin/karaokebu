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
      <h2 id={titleId} className={browser.app === "x" ? styles.pointerTitle : styles.title}>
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
          <path className={styles.curl} pathLength={1} d="M62 8C66 50 44 84 12 110" />
          <path className={styles.head} d="M26 109 12 110l4-13.5" />
        </svg>
      )}
    </dialog>
  );
};
