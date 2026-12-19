import { attachFluidCanvas } from "#/shared/lib/fluid.ts";
import styles from "#/shared/ui/FluidBackdrop/FluidBackdrop.module.css";

export const FluidBackdrop = () => (
  <div className={styles.backdrop} aria-hidden="true">
    <canvas ref={attachFluidCanvas} className={styles.fluid} />
    <div className={styles.grain} />
  </div>
);
