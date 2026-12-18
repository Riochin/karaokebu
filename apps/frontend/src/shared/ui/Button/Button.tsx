import type { ComponentProps } from "react";

import styles from "#/shared/ui/Button/Button.module.css";

type ButtonProps = Omit<ComponentProps<"button">, "type"> & {
  type?: "button" | "submit";
  variant?: "primary" | "secondary";
};

export const Button = ({
  className,
  type = "button",
  variant = "secondary",
  ...props
}: ButtonProps) => {
  const base = variant === "primary" ? styles.primary : styles.button;
  return (
    <button
      {...props}
      type={type === "submit" ? "submit" : "button"}
      className={className ? `${base} ${className}` : base}
    />
  );
};
