import type { ReactNode } from "react";

import styles from "#/shared/ui/Ink/Ink.module.css";

type InkProps = {
  block?: boolean;
  children: ReactNode;
};

export const Ink = ({ block = false, children }: InkProps) =>
  block ? (
    <div className={styles.block}>{children}</div>
  ) : (
    <span className={styles.paint}>{children}</span>
  );
