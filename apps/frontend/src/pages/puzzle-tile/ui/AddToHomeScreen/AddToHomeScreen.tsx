import { PlusSquareIcon } from "@phosphor-icons/react";

import styles from "#/pages/puzzle-tile/ui/AddToHomeScreen/AddToHomeScreen.module.css";

export const AddToHomeScreen = () => (
  <p className={styles.note}>
    <span className={styles.icon}>
      <PlusSquareIcon weight="bold" aria-hidden="true" />
    </span>
    Add to Home Screen for full screen
  </p>
);
