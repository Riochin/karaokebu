import type { ComponentProps } from "react";

import styles from "#/shared/ui/Button/Button.module.css";
import { Spinner } from "#/shared/ui/Spinner/index.ts";

type ButtonProps = Omit<ComponentProps<"button">, "type"> & {
  type?: "button" | "submit";
  variant?: "primary" | "secondary";
  pending?: boolean;
};

export const Button = ({
  className,
  type = "button",
  variant = "secondary",
  pending = false,
  disabled = false,
  children,
  ...props
}: ButtonProps) => {
  const base = variant === "primary" ? styles.primary : styles.button;
  return (
    <button
      {...props}
      type={type === "submit" ? "submit" : "button"}
      className={className ? `${base} ${className}` : base}
      disabled={disabled || pending}
      aria-busy={pending}
    >
      <span className={styles.content}>{children}</span>
      {pending && <Spinner className={styles.spinner} />}
    </button>
  );
};
