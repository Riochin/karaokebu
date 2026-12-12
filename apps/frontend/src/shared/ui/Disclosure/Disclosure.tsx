import type { ReactNode } from "react";

import styles from "#/shared/ui/Disclosure/Disclosure.module.css";

type DisclosureProps = {
  summary: string;
  defaultOpen?: boolean;
  panelClassName?: string;
  children: ReactNode;
};

export const Disclosure = ({
  summary,
  defaultOpen = false,
  panelClassName,
  children,
}: DisclosureProps) => (
  <details open={defaultOpen}>
    <summary className={styles.summary}>{summary}</summary>
    <div className={panelClassName}>{children}</div>
  </details>
);
