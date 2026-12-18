import { PlusIcon, QrCodeIcon } from "@phosphor-icons/react";
import { Link } from "react-router";

import styles from "#/pages/home/ui/HomePage/HomePage.module.css";
import { APP_NAME } from "#/shared/config/index.ts";
import { LinkButton } from "#/shared/ui/index.ts";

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
        <PlusIcon weight="bold" aria-hidden="true" />
        部屋をつくる
      </LinkButton>
      <LinkButton to="/puzzles/join">
        <QrCodeIcon weight="bold" aria-hidden="true" />
        参加する
      </LinkButton>
    </div>
    <Link to="/dev" className={styles.devLink}>
      開発用のページ
    </Link>
  </main>
);
