import { useEffect } from "react";

import { detectFeatures } from "#/pages/check-webcodecs/lib/detect-features.ts";
import { useClientValue } from "#/pages/check-webcodecs/lib/use-client-value.ts";
import styles from "#/pages/check-webcodecs/ui/FeatureList/FeatureList.module.css";

type Props = {
  onReport: (key: string, value: unknown) => void;
};

export const FeatureList = ({ onReport }: Props) => {
  const features = useClientValue(detectFeatures);

  useEffect(() => {
    if (features !== undefined) {
      onReport("features", features);
    }
  }, [features, onReport]);

  return (
    <section className={styles.root}>
      <h2 className={styles.subtitle}>API の有無</h2>
      {features === undefined ? (
        <p>確認中…</p>
      ) : (
        <>
          <ul className={styles.apis}>
            {Object.entries(features.apis).map(([name, available]) => (
              <li key={name} className={available ? styles.yes : styles.no}>
                {available ? "○" : "×"} {name}
              </li>
            ))}
          </ul>
          <dl className={styles.env}>
            <dt>User Agent</dt>
            <dd>{features.userAgent}</dd>
            <dt>CPU コア数</dt>
            <dd>{features.hardwareConcurrency}</dd>
            <dt>deviceMemory</dt>
            <dd>{features.deviceMemory ?? "取得できない"}</dd>
            <dt>画面 (CSS px) / DPR</dt>
            <dd>
              {features.screen} / {features.devicePixelRatio}
            </dd>
          </dl>
        </>
      )}
    </section>
  );
};
