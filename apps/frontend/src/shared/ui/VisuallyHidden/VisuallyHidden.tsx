import type { ReactNode } from "react";

import styles from "#/shared/ui/VisuallyHidden/VisuallyHidden.module.css";

type Props = {
  as?: "h1" | "p" | "span";
  children: ReactNode;
};

export const VisuallyHidden = ({ as: Tag = "span", children }: Props) => (
  <Tag className={styles.root}>{children}</Tag>
);
