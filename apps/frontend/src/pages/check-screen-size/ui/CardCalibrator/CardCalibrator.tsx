import { CARD_SIDE_MM, type CardSide } from "#/pages/check-screen-size/model/card.ts";
import styles from "#/pages/check-screen-size/ui/CardCalibrator/CardCalibrator.module.css";

type Props = {
  side: CardSide;
  sidePx: number;
  mmPerCssPx: number;
  screenWidth: number | undefined;
  screenHeight: number | undefined;
  onSideChange: (side: CardSide) => void;
  onSidePxChange: (sidePx: number) => void;
};

const STEPS = [-1, -0.25, 0.25, 1];
const MIN_PX = 150;
const MAX_PX = 900;
const RULER_MM = 50;

const clamp = (value: number) => Math.min(MAX_PX, Math.max(MIN_PX, value));

export const CardCalibrator = ({
  side,
  sidePx,
  mmPerCssPx,
  screenWidth,
  screenHeight,
  onSideChange,
  onSidePxChange,
}: Props) => {
  const pxPerMm = 1 / mmPerCssPx;
  return (
    <section className={styles.root}>
      <h2 className={styles.title}>カードを当てて実寸を測る</h2>
      <ol className={styles.steps}>
        <li>
          クレジットカード・交通系 IC・免許証・マイナンバーカード (どれも 85.60 × 53.98 mm)
          を用意する。ページの拡大率は 100% にしておく
        </li>
        <li>カードを縦向きにして、下の青い帯の左端にカードの左端をそろえて画面に置く</li>
        <li>帯がカードの右からはみ出さず、ちょうど隠れる幅になるまでボタンで調整する</li>
      </ol>

      <fieldset className={styles.sides}>
        <legend>合わせる辺</legend>
        <label>
          <input
            type="radio"
            name="card-side"
            checked={side === "short"}
            onChange={() => {
              onSideChange("short");
            }}
          />
          短い辺 53.98 mm (スマホ)
        </label>
        <label>
          <input
            type="radio"
            name="card-side"
            checked={side === "long"}
            onChange={() => {
              onSideChange("long");
            }}
          />
          長い辺 85.60 mm (iPad)
        </label>
      </fieldset>

      <div className={styles.controls}>
        {STEPS.map((step) => (
          <button
            key={step}
            type="button"
            className={styles.step}
            onClick={() => {
              onSidePxChange(clamp(sidePx + step));
            }}
          >
            {step > 0 ? `+${step}` : step}
          </button>
        ))}
        <input
          type="range"
          className={styles.range}
          min={MIN_PX}
          max={MAX_PX}
          step={0.25}
          value={sidePx}
          aria-label="帯の幅 (CSS px)"
          onChange={(event) => {
            onSidePxChange(Number(event.currentTarget.value));
          }}
        />
      </div>

      <div className={styles.band} style={{ width: `${sidePx}px` }}>
        {CARD_SIDE_MM[side]} mm = {sidePx} px
      </div>

      <dl className={styles.result}>
        <dt>1 CSS px</dt>
        <dd>{mmPerCssPx.toFixed(4)} mm</dd>
        <dt>画面全体 (screen)</dt>
        <dd>
          {screenWidth === undefined || screenHeight === undefined
            ? "計測中…"
            : `${(screenWidth * mmPerCssPx).toFixed(1)} × ${(screenHeight * mmPerCssPx).toFixed(1)} mm`}
        </dd>
      </dl>

      <div>
        <p className={styles.rulerLabel}>
          確認用の {RULER_MM} mm 定規 (いまの値で描画。本物の定規と比べる)
        </p>
        <div
          className={styles.ruler}
          style={{
            backgroundSize: `${pxPerMm * 10}px 100%, ${pxPerMm}px 40%`,
            width: `${RULER_MM * pxPerMm}px`,
          }}
        />
      </div>
    </section>
  );
};
