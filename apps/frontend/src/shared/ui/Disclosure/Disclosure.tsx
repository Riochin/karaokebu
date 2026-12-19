import type { ReactNode } from "react";

import styles from "#/shared/ui/Disclosure/Disclosure.module.css";

type DisclosureProps = {
  summary: string;
  icon?: ReactNode;
  defaultOpen?: boolean;
  panelClassName?: string;
  children: ReactNode;
};

export const Disclosure = ({
  summary,
  icon,
  defaultOpen = false,
  panelClassName,
  children,
}: DisclosureProps) => (
  <details className={styles.root} open={defaultOpen}>
    <summary className={styles.summary}>
      {icon}
      {summary}
    </summary>
    <div className={panelClassName}>{children}</div>
  </details>
);
