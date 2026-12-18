import {
  ArrowsOutIcon,
  ArrowsOutLineHorizontalIcon,
  CheckIcon,
  DotsThreeIcon,
  XIcon,
} from "@phosphor-icons/react";

import styles from "#/shared/ui/ClayBadge/ClayBadge.module.css";

const ICONS = {
  check: CheckIcon,
  cross: XIcon,
  dots: DotsThreeIcon,
  expand: ArrowsOutIcon,
  pinch: ArrowsOutLineHorizontalIcon,
};

type ClayBadgeProps = {
  tone: "success" | "danger" | "waiting" | "primary";
  icon: keyof typeof ICONS;
  size?: "small" | "medium" | "large";
};

export const ClayBadge = ({ tone, icon, size = "medium" }: ClayBadgeProps) => {
  const Icon = ICONS[icon];
  return (
    <span className={`${styles[tone]} ${styles[size]}`} aria-hidden="true">
      <Icon className={styles.icon} weight="bold" />
    </span>
  );
};
