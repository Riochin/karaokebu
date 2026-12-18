import { PlusIcon, QrCodeIcon } from "@phosphor-icons/react";
import { Link } from "react-router";

import styles from "#/pages/home/ui/HomePage/HomePage.module.css";
import { LinkButton, Logo, Screen } from "#/shared/ui/index.ts";

export const HomePage = () => (
  <Screen
    brand={false}
    actions={
      <>
        <LinkButton to="/puzzles/new" variant="primary">
          <PlusIcon weight="bold" aria-hidden="true" />
          Create a room
        </LinkButton>
        <LinkButton to="/puzzles/join">
          <QrCodeIcon weight="bold" aria-hidden="true" />
          Join a room
        </LinkButton>
        <Link to="/dev" className={styles.devLink}>
          Developer pages
        </Link>
      </>
    }
  >
    <h1>
      <Logo size="large" />
    </h1>
  </Screen>
);
