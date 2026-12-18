import styles from "#/shared/ui/Spinner/Spinner.module.css";

type SpinnerProps = {
  size?: "small" | "large";
  className?: string;
};

export const Spinner = ({ size = "small", className }: SpinnerProps) => (
  <span className={className ? `${styles[size]} ${className}` : styles[size]} aria-hidden="true" />
);
