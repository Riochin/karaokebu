import { useId, type ReactNode } from "react";

import styles from "#/shared/ui/Section/Section.module.css";

type Props = {
  title: string;
  align?: "start" | "stretch";
  children: ReactNode;
};

export const Section = ({ title, align = "stretch", children }: Props) => {
  const headingId = useId();
  return (
    <section
      className={align === "start" ? styles.alignStart : styles.root}
      aria-labelledby={headingId}
    >
      <h2 id={headingId} className={styles.heading}>
        {title}
      </h2>
      {children}
    </section>
  );
};
