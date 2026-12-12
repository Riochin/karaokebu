import type { ReactNode } from "react";

import styles from "#/shared/ui/Hint/Hint.module.css";

type Props = {
  id?: string;
  children: ReactNode;
};

export const Hint = ({ id, children }: Props) => (
  <p id={id} className={styles.hint}>
    {children}
  </p>
);
