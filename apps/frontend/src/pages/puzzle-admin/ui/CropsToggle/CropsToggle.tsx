import { EyeIcon, EyeSlashIcon } from "@phosphor-icons/react";

import styles from "#/pages/puzzle-admin/ui/CropsToggle/CropsToggle.module.css";

type CropsToggleProps = {
  shown: boolean;
  onToggle: () => void;
};

export const CropsToggle = ({ shown, onToggle }: CropsToggleProps) => (
  <button
    type="button"
    className={styles.toggle}
    aria-label="Show where each phone is"
    aria-pressed={shown}
    onClick={onToggle}
  >
    {shown ? (
      <EyeSlashIcon weight="bold" aria-hidden="true" />
    ) : (
      <EyeIcon weight="bold" aria-hidden="true" />
    )}
  </button>
);
