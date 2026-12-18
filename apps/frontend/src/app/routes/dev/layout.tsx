import { Outlet } from "react-router";

import styles from "#/app/routes/dev/layout.module.css";

const DevLayout = () => (
  <div className={styles.root}>
    <Outlet />
  </div>
);

export default DevLayout;
