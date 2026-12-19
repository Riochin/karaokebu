import { useId } from "react";

import { UploadSimpleIcon, XIcon } from "@phosphor-icons/react";

import styles from "#/pages/puzzle-admin/ui/UploadErrorDialog/UploadErrorDialog.module.css";
import motion from "#/shared/styles/icon-motion.module.css";
import { Button } from "#/shared/ui/index.ts";

type UploadErrorDialogProps = {
  kind: "image" | "video";
  message: string;
  uploadAction: (form: FormData) => void;
};

export const UploadErrorDialog = ({ kind, message, uploadAction }: UploadErrorDialogProps) => {
  const titleId = useId();
  const messageId = useId();

  return (
    <dialog
      ref={(dialog) => {
        if (dialog && dialog.dataset.shown === undefined) {
          dialog.dataset.shown = "";
          dialog.showModal();
        }
      }}
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={messageId}
      className={styles.dialog}
    >
      <h2 id={titleId} className={styles.title}>
        {kind === "video" ? "Couldn't use that video" : "Couldn't use that image"}
      </h2>
      <p id={messageId} className={styles.message}>
        {message}
      </p>
      <form action={uploadAction}>
        {kind === "video" && <input type="hidden" name="source" value="file" />}
        <label className={styles.choose}>
          <input
            className={styles.input}
            type="file"
            name="file"
            accept={kind === "video" ? "video/*" : "image/*"}
            onChange={(event) => {
              event.currentTarget.form?.requestSubmit();
              event.currentTarget.closest("dialog")?.close();
            }}
          />
          <UploadSimpleIcon className={motion.lift} weight="bold" aria-hidden="true" />
          {kind === "video" ? "Choose another video" : "Choose another image"}
        </label>
      </form>
      <form method="dialog">
        <Button type="submit" className={styles.close} aria-label="Close">
          <XIcon className={motion.turn} weight="bold" aria-hidden="true" />
        </Button>
      </form>
    </dialog>
  );
};
