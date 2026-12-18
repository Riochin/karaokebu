import { ViewTransition, type ReactNode } from "react";

import { Link } from "react-router";

import { APP_NAME } from "#/shared/config/index.ts";
import { Logo } from "#/shared/ui/Logo/index.ts";
import styles from "#/shared/ui/Screen/Screen.module.css";

type ScreenProps = {
  heading?: ReactNode;
  actions?: ReactNode;
  status?: ReactNode;
  brand?: boolean;
  step?: string;
  children: ReactNode;
};

export const Screen = ({
  heading,
  actions,
  status,
  brand = true,
  step = "",
  children,
}: ScreenProps) => (
  <>
    <header className={styles.header}>
      {brand && (
        <Link
          to="/"
          className={styles.brand}
          aria-label={`${APP_NAME} home`}
          onClick={() => {
            document.documentElement.dataset.direction = "back";
          }}
        >
          <Logo />
        </Link>
      )}
      {status}
    </header>
    <ViewTransition key={step} enter="screenEnter" exit="screenExit" update="none">
      <main className={styles.body}>
        {heading && <div className={styles.heading}>{heading}</div>}
        <div className={styles.content}>{children}</div>
        {actions && <div className={styles.actions}>{actions}</div>}
      </main>
    </ViewTransition>
  </>
);
