import { useEffect, useState } from "react";

import { buildReport } from "#/pages/check-screen-size/model/build-report.ts";
import {
  CARD_SIDE_MM,
  DEFAULT_MM_PER_CSS_PX,
  type CardSide,
} from "#/pages/check-screen-size/model/card.ts";
import {
  collectScreenInfo,
  type ScreenInfo,
} from "#/pages/check-screen-size/model/collect-screen-info.ts";
import { CardCalibrator } from "#/pages/check-screen-size/ui/CardCalibrator/index.ts";
import { DeviceEstimate } from "#/pages/check-screen-size/ui/DeviceEstimate/index.ts";
import { InfoTable } from "#/pages/check-screen-size/ui/InfoTable/index.ts";
import { ReportBox } from "#/pages/check-screen-size/ui/ReportBox/index.ts";
import styles from "#/pages/check-screen-size/ui/ScreenSizeCheckPage/ScreenSizeCheckPage.module.css";

export const ScreenSizeCheckPage = () => {
  const [info, setInfo] = useState<ScreenInfo | null>(null);
  const [side, setSide] = useState<CardSide>("short");
  const [sidePx, setSidePx] = useState(CARD_SIDE_MM.short / DEFAULT_MM_PER_CSS_PX);
  const [deviceName, setDeviceName] = useState("");

  useEffect(() => {
    let active = true;
    collectScreenInfo()
      .then((next) => {
        if (!active) {
          return;
        }
        setInfo(next);
        const initialSide = next.appleKind === "iPad" ? "long" : "short";
        const estimate = next.appleMatches[0]?.mmPerCssPx ?? DEFAULT_MM_PER_CSS_PX;
        setSide(initialSide);
        setSidePx(Math.round((CARD_SIDE_MM[initialSide] / estimate) * 4) / 4);
      })
      .catch(console.error);
    return () => {
      active = false;
    };
  }, []);

  const mmPerCssPx = CARD_SIDE_MM[side] / sidePx;

  const changeSide = (next: CardSide) => {
    setSidePx(
      (current) => Math.round(((current * CARD_SIDE_MM[next]) / CARD_SIDE_MM[side]) * 4) / 4,
    );
    setSide(next);
  };

  const remeasure = () => {
    collectScreenInfo().then(setInfo).catch(console.error);
  };

  return (
    <main className={styles.root}>
      <h1 className={styles.title}>画面の実寸チェック</h1>
      <p>
        この端末の画面が机の上で何 mm
        になるかを調べるページ。ブラウザが返す値と、カードを当てて測った値を並べて表示する。最後の「報告用テキスト」をコピーしてチームに送る。
      </p>

      <DeviceEstimate info={info} mmPerCssPx={mmPerCssPx} />

      <CardCalibrator
        side={side}
        sidePx={sidePx}
        mmPerCssPx={mmPerCssPx}
        screenWidth={info?.screenWidth}
        screenHeight={info?.screenHeight}
        onSideChange={changeSide}
        onSidePxChange={setSidePx}
      />

      {info ? (
        <>
          <ReportBox
            deviceName={deviceName}
            onDeviceNameChange={setDeviceName}
            text={buildReport({ deviceName, info, mmPerCssPx, side, sidePx })}
          />
          <section className={styles.section}>
            <h2 className={styles.subtitle}>ブラウザが返す値</h2>
            <button type="button" onClick={remeasure}>
              再計測 (画面を回転したあとなど)
            </button>
            <InfoTable rows={info.rows} />
          </section>
        </>
      ) : (
        <p>計測中…</p>
      )}
    </main>
  );
};
