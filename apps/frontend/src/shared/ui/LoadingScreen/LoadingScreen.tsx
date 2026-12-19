import { Ink } from "#/shared/ui/Ink/index.ts";
import { LiveStatus } from "#/shared/ui/LiveStatus/index.ts";
import styles from "#/shared/ui/LoadingScreen/LoadingScreen.module.css";
import { Spinner } from "#/shared/ui/Spinner/index.ts";

type LoadingScreenProps = {
  message: string;
};

export const LoadingScreen = ({ message }: LoadingScreenProps) => (
  <main className={styles.root}>
    <Spinner size="large" />
    <LiveStatus className={styles.message}>
      <Ink>{message}</Ink>
    </LiveStatus>
  </main>
);
