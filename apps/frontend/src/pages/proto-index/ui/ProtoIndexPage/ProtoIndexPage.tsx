import { Link } from "react-router";

import { prototypes } from "#/pages/proto-index/model/prototypes.ts";
import styles from "#/pages/proto-index/ui/ProtoIndexPage/ProtoIndexPage.module.css";

export const ProtoIndexPage = () => (
  <main className={styles.root}>
    <h1 className={styles.title}>マルチタイル配信 プロトタイプ</h1>
    <p>来場者のスマホを机に並べると、全部で 1 枚の画面になる。そのアイデアごとの試作品。</p>
    <ul className={styles.list}>
      {prototypes.map((prototype) => (
        <li key={prototype.slug} className={styles.item}>
          <Link to={`/dev/proto/${prototype.slug}`} className={styles.link}>
            {prototype.title}
          </Link>
          <p className={styles.description}>{prototype.description}</p>
        </li>
      ))}
    </ul>
    <Link to="/dev">開発用のページ一覧へ</Link>
  </main>
);
