import { useId } from "react";

import styles from "#/shared/ui/FluidBackdrop/FluidBackdrop.module.css";

export const FluidBackdrop = () => {
  const filterId = useId();
  return (
    <svg
      className={styles.backdrop}
      viewBox="0 0 100 100"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <filter id={filterId} x="-30%" y="-30%" width="160%" height="160%">
        <feTurbulence type="fractalNoise" baseFrequency="0.011" numOctaves="2" seed="7" />
        <feDisplacementMap in="SourceGraphic" scale="55" />
        <feGaussianBlur stdDeviation="5" />
      </filter>
      <g filter={`url(#${filterId})`}>
        <ellipse className={styles.a} cx="18" cy="14" rx="38" ry="26" />
        <ellipse className={styles.b} cx="88" cy="34" rx="30" ry="30" />
        <ellipse className={styles.d} cx="10" cy="68" rx="28" ry="24" />
        <ellipse className={styles.c} cx="74" cy="92" rx="42" ry="24" />
        <ellipse className={styles.a} cx="48" cy="54" rx="16" ry="12" />
      </g>
    </svg>
  );
};
