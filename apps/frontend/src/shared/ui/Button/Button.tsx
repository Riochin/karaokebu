import type { ComponentProps } from "react";

import styles from "#/shared/ui/Button/Button.module.css";

type Props = Omit<ComponentProps<"button">, "type"> & {
  type?: "button" | "submit";
};

export const Button = ({ className, type = "button", ...props }: Props) => (
  <button
    {...props}
    type={type === "submit" ? "submit" : "button"}
    className={className ? `${styles.button} ${className}` : styles.button}
  />
);
