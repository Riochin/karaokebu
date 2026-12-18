import type { ReactNode } from "react";

import styles from "#/shared/ui/Card/Card.module.css";

type CardProps = {
  as?: "div" | "section";
  className?: string;
  children: ReactNode;
};

export const Card = ({ as: Tag = "div", className, children }: CardProps) => (
  <Tag className={className ? `${styles.card} ${className}` : styles.card}>{children}</Tag>
);
