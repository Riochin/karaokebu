import { useState, type ComponentProps, type ReactNode } from "react";

import { Link, useLocation, useNavigation } from "react-router";

import styles from "#/shared/ui/Button/Button.module.css";
import { Spinner } from "#/shared/ui/Spinner/index.ts";

type ButtonProps = Omit<ComponentProps<"button">, "type"> & {
  to?: string;
  type?: "button" | "submit";
  variant?: "primary" | "secondary";
  icon?: ReactNode;
  direction?: "forward" | "back";
  pending?: boolean;
};

export const Button = ({
  to,
  className,
  type = "button",
  variant = "secondary",
  icon,
  direction,
  pending = false,
  disabled = false,
  children,
  onClick,
  ...props
}: ButtonProps) => {
  const location = useLocation();
  const navigation = useNavigation();
  const [pressedAt, setPressedAt] = useState<string | null>(null);
  const base = variant === "primary" ? styles.primary : styles.button;
  const classes = className ? `${base} ${className}` : base;
  const navigating = navigation.state !== "idle" && pressedAt === location.key;

  return to === undefined ? (
    <button
      {...props}
      type={type === "submit" ? "submit" : "button"}
      className={classes}
      disabled={disabled || pending}
      aria-busy={pending}
      onClick={(event) => {
        if (direction) {
          document.documentElement.dataset.direction = direction;
        }
        onClick?.(event);
      }}
    >
      <span className={styles.content}>
        {icon && <span className={styles.icon}>{icon}</span>}
        {children}
      </span>
      {pending && <Spinner className={styles.spinner} />}
    </button>
  ) : (
    <Link
      to={to}
      prefetch="intent"
      className={classes}
      aria-busy={navigating}
      onClick={() => {
        document.documentElement.dataset.direction = direction ?? "forward";
        setPressedAt(location.key);
      }}
    >
      <span className={styles.content}>
        {icon && <span className={styles.icon}>{icon}</span>}
        {children}
      </span>
      {navigating && <Spinner className={styles.spinner} />}
    </Link>
  );
};
