import { Link } from "react-router";

import styles from "#/pages/home/ui/HomePage/HomePage.module.css";

type HomePageProps = {
  message: string;
};

export const HomePage = ({ message }: HomePageProps) => (
  <main className={styles.root}>
    <h1 className={styles.title}>{message}</h1>
    <Link to="/songs">曲一覧へ</Link>
    <Link to="/proto">マルチタイル配信 プロトタイプ一覧へ</Link>
    <Link to="/rooms/new">端末の間でボールを転がす部屋を作る</Link>
    <Link to="/puzzles/new">端末を並べる敷き詰めパズルの部屋を作る</Link>
  </main>
);
