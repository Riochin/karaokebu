import { PlusIcon, QrCodeIcon } from "@phosphor-icons/react";

import styles from "#/pages/home/ui/HomePage/HomePage.module.css";
import motion from "#/shared/styles/icon-motion.module.css";
import { Button, Logo, Screen } from "#/shared/ui/index.ts";

export const HomePage = () => (
  <Screen
    brand={false}
    actions={
      <div className={styles.actions}>
        <Button
          to="/puzzles/join"
          className={styles.action}
          icon={<QrCodeIcon className={motion.pop} weight="bold" aria-hidden="true" />}
        >
          Join a room
        </Button>
        <Button
          to="/puzzles/new"
          variant="primary"
          className={styles.action}
          icon={<PlusIcon className={motion.turn} weight="bold" aria-hidden="true" />}
        >
          Create a room
        </Button>
      </div>
    }
  >
    <h1>
      <Logo size="large" />
    </h1>
  </Screen>
);
