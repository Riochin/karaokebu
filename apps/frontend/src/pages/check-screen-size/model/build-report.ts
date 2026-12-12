import { CARD_SIDE_MM, type CardSide } from "#/pages/check-screen-size/model/card.ts";

import type { ScreenInfo } from "#/pages/check-screen-size/model/collect-screen-info.ts";

type ReportInput = {
  deviceName: string;
  info: ScreenInfo;
  side: CardSide;
  sidePx: number;
  mmPerCssPx: number;
};

const formatMm = (value: number) => value.toFixed(1);

export const buildReport = ({ deviceName, info, side, sidePx, mmPerCssPx }: ReportInput) => {
  const matches =
    info.appleMatches.length === 0
      ? ["推定候補: なし"]
      : info.appleMatches.map(
          (match) =>
            `推定候補: ${match.models} (${formatMm(match.widthMm)} × ${formatMm(match.heightMm)} mm, 1px = ${match.mmPerCssPx.toFixed(4)} mm)`,
        );
  return [
    `実際の機種: ${deviceName || "(未入力)"}`,
    ...matches,
    `カード測定: ${CARD_SIDE_MM[side]} mm = ${sidePx} px → 1px = ${mmPerCssPx.toFixed(4)} mm`,
    `カード測定での画面: ${formatMm(info.screenWidth * mmPerCssPx)} × ${formatMm(info.screenHeight * mmPerCssPx)} mm`,
    ...info.rows.map((row) => `${row.label}: ${row.value}`),
  ].join("\n");
};
