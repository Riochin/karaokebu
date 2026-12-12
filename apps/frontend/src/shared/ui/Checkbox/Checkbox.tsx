import type { ReactNode } from "react";

import styles from "#/shared/ui/Checkbox/Checkbox.module.css";

type CheckboxProps = {
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
};

export const Checkbox = ({ checked, disabled = false, onChange, children }: CheckboxProps) => (
  <label className={styles.root}>
    <input
      className={styles.input}
      type="checkbox"
      checked={checked}
      disabled={disabled}
      onChange={(event) => {
        onChange(event.currentTarget.checked);
      }}
    />
    {children}
  </label>
);
