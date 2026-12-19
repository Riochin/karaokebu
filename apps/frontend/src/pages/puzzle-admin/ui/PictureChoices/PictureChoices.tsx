import { UploadSimpleIcon } from "@phosphor-icons/react";
import { Form } from "react-router";

import { mediaUrl, SAMPLE_IMAGES } from "#/entities/puzzle/index.ts";
import styles from "#/pages/puzzle-admin/ui/PictureChoices/PictureChoices.module.css";
import { Button, ClayBadge, Disclosure, VisuallyHidden } from "#/shared/ui/index.ts";

type PictureChoicesProps = {
  roomId: string;
  formId: string;
  action: string;
  selected: string | null;
  uploadVersion: number | null;
  uploadAction: (form: FormData) => void;
  uploading: boolean;
};

export const PictureChoices = ({
  roomId,
  formId,
  action,
  selected,
  uploadVersion,
  uploadAction,
  uploading,
}: PictureChoicesProps) => (
  <>
    <Form id={formId} method="get" action={action} className={styles.form}>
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
              defaultChecked={selected === null ? i === 0 : selected === sample.id}
            />
            <img src={sample.thumb} alt="" className={styles.thumb} />
            <span className={styles.choiceLabel}>{sample.label}</span>
            <span className={styles.choiceCheck}>
              <ClayBadge tone="primary" icon="check" size="small" />
            </span>
          </label>
        ))}
        {uploadVersion !== null && (
          <label className={styles.choice}>
            <input
              className={styles.choiceInput}
              type="radio"
              name="image"
              value="upload"
              defaultChecked={selected === "upload"}
            />
            <img
              src={mediaUrl(roomId, { kind: "upload", version: uploadVersion }) ?? ""}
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
    </Form>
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
      </form>
    </Disclosure>
  </>
);
