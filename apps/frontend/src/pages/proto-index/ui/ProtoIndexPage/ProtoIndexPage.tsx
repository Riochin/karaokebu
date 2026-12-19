import { Link } from "react-router";

import { prototypes } from "#/pages/proto-index/model/prototypes.ts";
import styles from "#/pages/proto-index/ui/ProtoIndexPage/ProtoIndexPage.module.css";

export const ProtoIndexPage = () => (
  <main className={styles.root}>
    <h1 className={styles.title}>Multi-tile streaming prototypes</h1>
    <p>
      Phones laid on a table by visitors become one screen. These are prototypes of ideas for it.
    </p>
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
    <Link to="/dev">Back to dev pages</Link>
  </main>
);
