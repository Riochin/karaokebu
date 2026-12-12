import { useCallback, useState } from "react";

import styles from "#/pages/check-webcodecs/ui/CheckWebcodecsPage/CheckWebcodecsPage.module.css";
import { DecodeBench } from "#/pages/check-webcodecs/ui/DecodeBench/index.ts";
import { FeatureList } from "#/pages/check-webcodecs/ui/FeatureList/index.ts";
import { PlaybackTest } from "#/pages/check-webcodecs/ui/PlaybackTest/index.ts";
import { SupportMatrix } from "#/pages/check-webcodecs/ui/SupportMatrix/index.ts";

type ReportHandler = (key: string, value: unknown) => void;

export const CheckWebcodecsPage = () => {
  const [report, setReport] = useState<Record<string, unknown>>({});
  const [copied, setCopied] = useState(false);

  const onReport = useCallback<ReportHandler>((key, value) => {
    setReport((prev) => ({ ...prev, [key]: value }));
  }, []);

  const copyReport = async () => {
    await navigator.clipboard.writeText(JSON.stringify(report, null, 2));
    setCopied(true);
  };

  return (
    <main className={styles.root}>
      <h1 className={styles.title}>WebCodecs チェック</h1>
      <p>
        VideoDecoder の対応状況と、自前で生成したテスト映像 (640x360 / 60fps / 2 秒)
        のデコード性能をこの端末で確かめる。
      </p>

      <FeatureList onReport={onReport} />
      <SupportMatrix onReport={onReport} />
      <DecodeBench onReport={onReport} />
      <PlaybackTest onReport={onReport} />

      <section className={styles.section}>
        <h2 className={styles.subtitle}>結果の共有</h2>
        <button
          type="button"
          onClick={() => {
            copyReport().catch(reportError);
          }}
        >
          結果を JSON でコピー
        </button>
        {copied && <p>コピーしました</p>}
      </section>
    </main>
  );
};
