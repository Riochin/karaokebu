import {
  BookOpenIcon,
  CaretLeftIcon,
  CaretRightIcon,
  CopyIcon,
  ExportIcon,
  PlusSquareIcon,
} from "@phosphor-icons/react";

import styles from "#/pages/puzzle-tile/ui/AddToHomeScreen/AddToHomeScreen.module.css";

export const AddToHomeScreen = () => (
  <div className={styles.guide}>
    <p className={styles.lead}>
      For a bigger screen... <span aria-hidden="true">↓</span>
    </p>
    <div
      className={styles.phone}
      role="img"
      aria-label="In the browser's toolbar, tap Share, then choose Add to Home Screen."
    >
      <span className={styles.sheet}>
        <span className={styles.placeholder} />
        <span className={styles.row}>
          Add to Home Screen
          <PlusSquareIcon weight="bold" aria-hidden="true" />
          <span className={styles.rowFinger} />
        </span>
        <span className={styles.placeholder} />
      </span>
      <span className={styles.bar}>
        <CaretLeftIcon className={styles.idle} weight="bold" aria-hidden="true" />
        <CaretRightIcon className={styles.idle} weight="bold" aria-hidden="true" />
        <span className={styles.share}>
          <ExportIcon weight="bold" aria-hidden="true" />
          <span className={styles.finger} />
        </span>
        <BookOpenIcon className={styles.idle} weight="bold" aria-hidden="true" />
        <CopyIcon className={styles.idle} weight="bold" aria-hidden="true" />
      </span>
      <span className={styles.homeIndicator} />
    </div>
  </div>
);
