import { HouseIcon } from "@phosphor-icons/react";

import styles from "#/pages/error/ui/ErrorPage/ErrorPage.module.css";
import { APP_NAME } from "#/shared/config/index.ts";
import { Button, ClayBadge, Ink, Screen } from "#/shared/ui/index.ts";

type ErrorPageProps = {
  heading: string;
  message: string;
};

export const ErrorPage = ({ heading, message }: ErrorPageProps) => (
  <Screen
    heading={<h1>{heading}</h1>}
    actions={
      <Button
        to="/"
        variant="primary"
        direction="back"
        icon={<HouseIcon weight="bold" aria-hidden="true" />}
      >
        Back to top
      </Button>
    }
  >
    <title>{`${message} | ${APP_NAME}`}</title>
    <ClayBadge tone="danger" icon="cross" />
    <p className={styles.message}>
      <Ink>{message}</Ink>
    </p>
  </Screen>
);
