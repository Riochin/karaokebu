import styles from "#/pages/check-screen-size/ui/InfoTable/InfoTable.module.css";

import type { InfoRow } from "#/pages/check-screen-size/model/collect-screen-info.ts";

type Props = {
  rows: InfoRow[];
};

export const InfoTable = ({ rows }: Props) => (
  <table className={styles.root}>
    <tbody>
      {rows.map((row) => (
        <tr key={row.label}>
          <th scope="row" className={styles.label}>
            {row.label}
          </th>
          <td className={styles.value}>
            <code>{row.value}</code>
          </td>
        </tr>
      ))}
    </tbody>
  </table>
);
