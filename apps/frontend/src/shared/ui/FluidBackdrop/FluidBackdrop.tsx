import { attachFluidCanvas } from "#/shared/lib/fluid.ts";
import styles from "#/shared/ui/FluidBackdrop/FluidBackdrop.module.css";

export const FluidBackdrop = () => (
  <canvas ref={attachFluidCanvas} className={styles.backdrop} aria-hidden="true" />
);
