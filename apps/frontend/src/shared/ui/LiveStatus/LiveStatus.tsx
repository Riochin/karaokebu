import type { ReactNode } from "react";

import styles from "#/shared/ui/LiveStatus/LiveStatus.module.css";

type LiveStatusProps = {
  className?: string;
  children: ReactNode;
};

export const LiveStatus = ({ className, children }: LiveStatusProps) => (
  <p role="status" className={className ? `${styles.status} ${className}` : styles.status}>
    {children}
  </p>
);
