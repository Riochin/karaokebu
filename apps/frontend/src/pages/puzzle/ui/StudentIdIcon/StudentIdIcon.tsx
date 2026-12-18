import styles from "#/pages/puzzle/ui/StudentIdIcon/StudentIdIcon.module.css";

type StudentIdIconProps = {
  className?: string;
};

export const StudentIdIcon = ({ className }: StudentIdIconProps) => (
  <svg
    className={className ? `${styles.icon} ${className}` : styles.icon}
    viewBox="0 0 172 108"
    aria-hidden="true"
  >
    <rect className={styles.card} width="172" height="108" rx="10" />
    <path className={styles.band} d="M0 10A10 10 0 0 1 10 0h152a10 10 0 0 1 10 10v20H0z" />
    <path
      className={styles.cap}
      d="m24 9 15 6-15 6-15-6zm-8 10.500v4c2 2.500 14 2.500 16 0v-4l-8 3.200z"
    />
    <rect className={styles.onBand} x="48" y="11" width="64" height="8" rx="4" />
    <rect className={styles.photo} x="14" y="42" width="46" height="54" rx="6" />
    <circle className={styles.person} cx="37" cy="62" r="9" />
    <path className={styles.person} d="M20 96c0-12 7.500-19 17-19s17 7 17 19z" />
    <rect className={styles.line} x="72" y="46" width="84" height="9" rx="4.500" />
    <rect className={styles.line} x="72" y="64" width="62" height="7" rx="3.500" />
    <rect className={styles.line} x="72" y="79" width="72" height="7" rx="3.500" />
  </svg>
);
