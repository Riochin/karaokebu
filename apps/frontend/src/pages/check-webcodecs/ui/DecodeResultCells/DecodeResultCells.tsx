import { formatMs } from "#/pages/check-webcodecs/lib/stats.ts";
import styles from "#/pages/check-webcodecs/ui/DecodeResultCells/DecodeResultCells.module.css";

import type { DecodeBenchResult } from "#/pages/check-webcodecs/lib/run-decode-bench.ts";

type Props = {
  result: DecodeBenchResult | undefined;
};

export const DecodeResultCells = ({ result }: Props) => {
  if (result === undefined) {
    return <td colSpan={4}>未実行</td>;
  }
  if (!result.ok) {
    return (
      <td colSpan={4} className={styles.no}>
        {result.error}
      </td>
    );
  }
  return (
    <>
      <td className={result.frames === result.expected ? styles.yes : styles.no}>
        {result.frames} / {result.expected}
      </td>
      <td>
        {formatMs(result.latency.avg)}
        <br />
        p95 {formatMs(result.latency.p95)} / 最大 {formatMs(result.latency.max)}
      </td>
      <td>{result.throughputFps.toFixed(0)} fps</td>
      <td className={result.stalled === 0 ? undefined : styles.no}>{result.stalled}</td>
    </>
  );
};
