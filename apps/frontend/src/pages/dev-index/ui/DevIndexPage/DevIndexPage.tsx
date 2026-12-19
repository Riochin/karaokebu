import { Link } from "react-router";

import { devPages } from "#/pages/dev-index/model/dev-pages.ts";
import styles from "#/pages/dev-index/ui/DevIndexPage/DevIndexPage.module.css";

export const DevIndexPage = () => (
  <main className={styles.root}>
    <h1 className={styles.title}>Dev pages</h1>
    <ul className={styles.list}>
      {devPages.map((page) => (
        <li key={page.path} className={styles.item}>
          <Link to={page.path} className={styles.link}>
            {page.title}
          </Link>
          <p className={styles.description}>{page.description}</p>
        </li>
      ))}
    </ul>
    <Link to="/">Back to home</Link>
  </main>
);
