import styles from "#/pages/check-screen-size/ui/DeviceEstimate/DeviceEstimate.module.css";

import type { ScreenInfo } from "#/pages/check-screen-size/model/collect-screen-info.ts";

type Props = {
  info: ScreenInfo | null;
  mmPerCssPx: number;
};

const formatPercent = (ratio: number) => `${ratio > 0 ? "+" : ""}${(ratio * 100).toFixed(1)}%`;

export const DeviceEstimate = ({ info, mmPerCssPx }: Props) => (
  <section className={styles.root}>
    <h2 className={styles.title}>機種表からの推定</h2>
    {info === null ? (
      <p>計測中…</p>
    ) : info.appleKind === null ? (
      <p>
        Apple 端末ではないため、機種表からは推定できない。
        {info.clientHintsModel
          ? `Client Hints の機種名は「${info.clientHintsModel}」。`
          : "Client Hints から機種名も取れなかった。"}
        下のカード合わせで測る。
      </p>
    ) : info.appleMatches.length === 0 ? (
      <p>
        {info.appleKind} だが、screen ({info.screenWidth} × {info.screenHeight}) と DPR
        の組み合わせが表にない。「画面表示の拡大」がオンか、表にない新機種の可能性がある。カード合わせで測る。
      </p>
    ) : (
      <>
        {info.appleMatches.length > 1 && (
          <p className={styles.warning}>
            同じ screen と DPR を返す機種が {info.appleMatches.length}{" "}
            つあり、ブラウザからは区別できない。
          </p>
        )}
        <ul className={styles.list}>
          {info.appleMatches.map((match) => (
            <li key={match.models} className={styles.item}>
              <span className={styles.models}>{match.models}</span>
              <span>
                {match.widthMm.toFixed(1)} × {match.heightMm.toFixed(1)} mm / 1px ={" "}
                {match.mmPerCssPx.toFixed(4)} mm
              </span>
              <span className={styles.diff}>
                カード測定との差 {formatPercent(mmPerCssPx / match.mmPerCssPx - 1)}
              </span>
            </li>
          ))}
        </ul>
      </>
    )}
  </section>
);
