import styles from "#/shared/ui/DrawnArrow/DrawnArrow.module.css";

type DrawnArrowProps = {
  curl: string;
  head: string;
  className?: string;
};

export const DrawnArrow = ({ curl, head, className }: DrawnArrowProps) => (
  <svg
    className={className ? `${styles.arrow} ${className}` : styles.arrow}
    viewBox="0 0 80 120"
    aria-hidden="true"
  >
    <path className={styles.curl} pathLength={1} d={curl} />
    <path className={styles.head} d={head} />
  </svg>
);
