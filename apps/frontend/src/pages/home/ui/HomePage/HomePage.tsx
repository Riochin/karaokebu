import styles from "#/pages/home/ui/HomePage/HomePage.module.css";

type Props = {
  message: string;
};

export const HomePage = ({ message }: Props) => (
  <main className={styles.root}>
    <h1 className={styles.title}>{message}</h1>
  </main>
);
