import type { ReactNode } from "react";

import { Link } from "react-router";

import styles from "#/shared/ui/Button/Button.module.css";

type LinkButtonProps = {
  to: string;
  variant?: "primary" | "secondary";
  children: ReactNode;
};

export const LinkButton = ({ to, variant = "secondary", children }: LinkButtonProps) => (
  <Link to={to} className={variant === "primary" ? styles.primary : styles.button}>
    {children}
  </Link>
);
