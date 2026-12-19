import { ViewTransition, type ReactNode } from "react";

import { Link } from "react-router";

import { APP_NAME } from "#/shared/config/index.ts";
import { Logo } from "#/shared/ui/Logo/index.ts";
import styles from "#/shared/ui/Screen/Screen.module.css";

type ScreenProps = {
  heading?: ReactNode;
  actions?: ReactNode;
  back?: ReactNode;
  status?: ReactNode;
  brand?: boolean;
  fit?: boolean;
  step?: string;
  children: ReactNode;
};

export const Screen = ({
  heading,
  actions,
  back,
  status,
  brand = true,
  fit = false,
  step = "",
  children,
}: ScreenProps) => (
  <>
    <ViewTransition
      name={brand ? "brand" : "no-brand"}
      enter="brandEnter"
      exit="brandExit"
      share="none"
      update="none"
    >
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
    </ViewTransition>
    <ViewTransition key={step} enter="screenEnter" exit="screenExit" update="none">
      <main className={fit ? `${styles.body} ${styles.fit}` : styles.body}>
        {heading && <div className={styles.heading}>{heading}</div>}
        <div className={styles.content}>{children}</div>
        {(back ?? actions) && (
          <div className={back ? styles.actionsWithBack : styles.actions}>
            {back}
            {actions}
          </div>
        )}
      </main>
    </ViewTransition>
  </>
);
