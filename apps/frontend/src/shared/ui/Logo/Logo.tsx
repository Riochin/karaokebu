import { ViewTransition } from "react";

import { APP_NAME } from "#/shared/config/index.ts";
import styles from "#/shared/ui/Logo/Logo.module.css";

type LogoProps = {
  size?: "small" | "large";
};

export const Logo = ({ size = "small" }: LogoProps) => (
  <ViewTransition name="logo" default="none" share="logoShare">
    <span className={styles[size]}>{APP_NAME}</span>
  </ViewTransition>
);
