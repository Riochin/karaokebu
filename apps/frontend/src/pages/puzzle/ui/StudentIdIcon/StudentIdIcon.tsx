import styles from "#/pages/puzzle/ui/StudentIdIcon/StudentIdIcon.module.css";

type StudentIdIconProps = {
  className?: string;
};

export const StudentIdIcon = ({ className }: StudentIdIconProps) => (
  <svg
    className={className ? `${styles.icon} ${className}` : styles.icon}
    viewBox="0 0 108 172"
    aria-hidden="true"
  >
    <rect className={styles.card} width="108" height="172" rx="10" />
    <path className={styles.band} d="M0 10A10 10 0 0 1 10 0h88a10 10 0 0 1 10 10v26H0z" />
    <path
      className={styles.cap}
      d="m25 11 15 6-15 6-15-6zm-8 10.500v4c2 2.500 14 2.500 16 0v-4l-8 3.200z"
    />
    <rect className={styles.onBand} x="48" y="14" width="46" height="8" rx="4" />
    <rect className={styles.photo} x="27" y="50" width="54" height="62" rx="6" />
    <circle className={styles.person} cx="54" cy="73" r="10" />
    <path className={styles.person} d="M34 112c0-14 9-22 20-22s20 8 20 22z" />
    <rect className={styles.line} x="18" y="124" width="72" height="9" rx="4.500" />
    <rect className={styles.line} x="28" y="142" width="52" height="7" rx="3.500" />
  </svg>
);
