import { PlusIcon, QrCodeIcon } from "@phosphor-icons/react";
import { Link } from "react-router";

import styles from "#/pages/home/ui/HomePage/HomePage.module.css";
import { LinkButton, Logo } from "#/shared/ui/index.ts";

export const HomePage = () => (
  <main className={styles.root}>
    <div className={styles.intro}>
      <h1 className={styles.title}>
        <Logo size="large" />
      </h1>
      <p className={styles.lead}>
        Line up your phones
        <br />
        to make one big picture
      </p>
    </div>
    <div className={styles.actions}>
      <LinkButton to="/puzzles/new" variant="primary">
        <PlusIcon weight="bold" aria-hidden="true" />
        Create a room
      </LinkButton>
      <LinkButton to="/puzzles/join">
        <QrCodeIcon weight="bold" aria-hidden="true" />
        Join a room
      </LinkButton>
    </div>
    <Link to="/dev" className={styles.devLink}>
      Developer pages
    </Link>
  </main>
);
