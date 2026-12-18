import { Link } from "react-router";

import styles from "#/pages/home/ui/HomePage/HomePage.module.css";
import { APP_NAME } from "#/shared/config/index.ts";
import { Disclosure, LinkButton } from "#/shared/ui/index.ts";

export const HomePage = () => (
  <main className={styles.root}>
    <div className={styles.scene} aria-hidden="true">
      <div className={styles.phoneLeft}>
        <div className={styles.screenLeft} />
      </div>
      <div className={styles.phoneCenter}>
        <div className={styles.screenCenter} />
      </div>
      <div className={styles.phoneRight}>
        <div className={styles.screenRight} />
      </div>
      <span className={styles.ballPink} />
      <span className={styles.ballBlue} />
      <span className={styles.ballAmber} />
    </div>
    <div className={styles.intro}>
      <h1 className={styles.title}>{APP_NAME}</h1>
      <p className={styles.lead}>
        スマホをならべて、
        <br />
        1枚の絵をつくろう
      </p>
    </div>
    <div className={styles.actions}>
      <LinkButton to="/puzzles/new" variant="primary">
        部屋をつくる
      </LinkButton>
      <p className={styles.note}>
        参加するときは、部屋の画面に出るQRコードをスマホで読み取ってください。
      </p>
    </div>
    <Disclosure summary="開発用のページ" panelClassName={styles.devLinks}>
      <Link to="/songs">曲一覧</Link>
      <Link to="/proto">マルチタイル配信のプロトタイプ一覧</Link>
      <Link to="/rooms/new">端末の間でボールを転がす部屋を作る</Link>
    </Disclosure>
  </main>
);
