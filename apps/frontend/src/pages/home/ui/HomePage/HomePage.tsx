import { Link } from "react-router";

import styles from "#/pages/home/ui/HomePage/HomePage.module.css";

type Props = {
  message: string;
};

export const HomePage = ({ message }: Props) => (
  <main className={styles.root}>
    <h1 className={styles.title}>{message}</h1>
    <Link to="/songs">曲一覧へ</Link>
    <Link to="/proto">マルチタイル配信 プロトタイプ一覧へ</Link>
  </main>
);
