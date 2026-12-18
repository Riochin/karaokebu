import styles from "#/shared/ui/ClayBadge/ClayBadge.module.css";

type ClayBadgeProps = {
  tone: "success" | "danger" | "waiting" | "primary";
  icon: "check" | "cross" | "dots" | "expand" | "pinch";
  size?: "small" | "medium" | "large";
};

export const ClayBadge = ({ tone, icon, size = "medium" }: ClayBadgeProps) => (
  <span className={`${styles[tone]} ${styles[size]}`} aria-hidden="true">
    <svg
      className={styles.icon}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {
        {
          check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
          cross: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
          dots: <path d="M6 12h.01M12 12h.01M18 12h.01" />,
          expand: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
          pinch: <path d="M3 12h6M6.5 9l3 3-3 3M21 12h-6M17.5 9l-3 3 3 3" />,
        }[icon]
      }
    </svg>
  </span>
);
