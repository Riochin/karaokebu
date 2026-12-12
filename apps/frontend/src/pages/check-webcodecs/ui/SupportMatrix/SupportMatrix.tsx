import { useEffect, useState } from "react";

import { hasVideoDecoder } from "#/pages/check-webcodecs/lib/detect-features.ts";
import { probeSupport, type ProbeResult } from "#/pages/check-webcodecs/lib/probe-support.ts";
import { useClientValue } from "#/pages/check-webcodecs/lib/use-client-value.ts";
import { accelerations, probeConfigs } from "#/pages/check-webcodecs/model/probe-configs.ts";
import styles from "#/pages/check-webcodecs/ui/SupportMatrix/SupportMatrix.module.css";

type Props = {
  onReport: (key: string, value: unknown) => void;
};

const cellText = (value: boolean | string | undefined) =>
  value === undefined ? "…" : value === true ? "○" : value === false ? "×" : value;

const cellClass = (value: boolean | string | undefined) =>
  value === true ? styles.yes : value === undefined ? undefined : styles.no;

export const SupportMatrix = ({ onReport }: Props) => {
  const [results, setResults] = useState<Record<string, ProbeResult>>({});
  const available = useClientValue(hasVideoDecoder);

  useEffect(() => {
    if (available !== true) {
      return;
    }
    const run = async () => {
      const entries = await Promise.all(
        probeConfigs.map(async (config) => {
          const result = await probeSupport(config);
          return [config.codec, result] as const;
        }),
      );
      const collected = Object.fromEntries(entries);
      setResults(collected);
      onReport("isConfigSupported", collected);
    };
    run().catch(reportError);
  }, [available, onReport]);

  return (
    <section className={styles.root}>
      <h2 className={styles.subtitle}>VideoDecoder.isConfigSupported</h2>
      {available === false ? (
        <p className={styles.no}>VideoDecoder がないため確認できない</p>
      ) : (
        <div className={styles.scroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>コーデック</th>
                <th>サイズ</th>
                {accelerations.map((acceleration) => (
                  <th key={acceleration}>{acceleration}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {probeConfigs.map((config) => (
                <tr key={config.codec}>
                  <td>
                    {config.label}
                    <br />
                    <code>{config.codec}</code>
                  </td>
                  <td>
                    {config.width}x{config.height}
                  </td>
                  {accelerations.map((acceleration) => {
                    const value = results[config.codec]?.[acceleration];
                    return (
                      <td key={acceleration} className={cellClass(value)}>
                        {cellText(value)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className={styles.note}>
        hardwareAcceleration は仕様上ヒントで、ブラウザは無視してよい。○
        でも実際にハードウェアで動くとは限らない。
      </p>
    </section>
  );
};
