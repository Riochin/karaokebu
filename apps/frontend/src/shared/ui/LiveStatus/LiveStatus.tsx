import type { ReactNode } from "react";

import styles from "#/shared/ui/LiveStatus/LiveStatus.module.css";

type Props = {
  className?: string;
  children: ReactNode;
};

export const LiveStatus = ({ className, children }: Props) => (
  <p role="status" className={className ? `${styles.status} ${className}` : styles.status}>
    {children}
  </p>
);
