import { useState, type ReactNode } from "react";

import { Link, useLocation, useNavigation } from "react-router";

import styles from "#/shared/ui/Button/Button.module.css";
import { Spinner } from "#/shared/ui/Spinner/index.ts";

type LinkButtonProps = {
  to: string;
  variant?: "primary" | "secondary";
  children: ReactNode;
};

export const LinkButton = ({ to, variant = "secondary", children }: LinkButtonProps) => {
  const location = useLocation();
  const navigation = useNavigation();
  const [pressedAt, setPressedAt] = useState<string | null>(null);
  const pending = navigation.state !== "idle" && pressedAt === location.key;
  return (
    <Link
      to={to}
      prefetch="intent"
      className={variant === "primary" ? styles.primary : styles.button}
      aria-busy={pending}
      onClick={() => {
        document.documentElement.dataset.direction = "forward";
        setPressedAt(location.key);
      }}
    >
      <span className={styles.content}>{children}</span>
      {pending && <Spinner className={styles.spinner} />}
    </Link>
  );
};
