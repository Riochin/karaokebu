import { panelColumns, panelRows, type PhotoAnchor } from "#/pages/proto-visual-quiz/model/quiz.ts";

import type { Rect } from "#/shared/lib/tiles/index.ts";

const defaultAspect = 4 / 3;

export const photoRect = (anchor: PhotoAnchor, aspect = defaultAspect): Rect => {
  const width = aspect >= 1 ? anchor.longSide : anchor.longSide * aspect;
  const height = aspect >= 1 ? anchor.longSide / aspect : anchor.longSide;
  return { height, width, x: anchor.centerX - width / 2, y: anchor.centerY - height / 2 };
};

export const panelRect = (photo: Rect, panel: number): Rect => {
  const width = photo.width / panelColumns;
  const height = photo.height / panelRows;
  return {
    height,
    width,
    x: photo.x + (panel % panelColumns) * width,
    y: photo.y + Math.floor(panel / panelColumns) * height,
  };
};

export const intersects = (a: Rect, b: Rect) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

const contains = (rect: Rect, x: number, y: number) =>
  x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;

export type AnswerLayout = {
  choices: Rect[];
  header: Rect;
};

export const answerLayout = (screen: Rect, choiceCount: number): AnswerLayout => {
  const pad = Math.min(screen.width, screen.height) * 0.06;
  const headerHeight = Math.min(screen.height * 0.3, 30);
  const header = {
    height: headerHeight,
    width: screen.width - pad * 2,
    x: screen.x + pad,
    y: screen.y + pad,
  };
  const columns = 2;
  const rows = Math.ceil(choiceCount / columns);
  const gridTop = header.y + header.height + pad / 2;
  const cellWidth = (screen.width - pad * (columns + 1)) / columns;
  const cellHeight = (screen.y + screen.height - pad - gridTop - pad * (rows - 1)) / rows;
  const choices = Array.from({ length: choiceCount }, (_, index) => ({
    height: cellHeight,
    width: cellWidth,
    x: screen.x + pad + (index % columns) * (cellWidth + pad),
    y: gridTop + Math.floor(index / columns) * (cellHeight + pad),
  }));
  return { choices, header };
};

export const hitChoice = (layout: AnswerLayout, x: number, y: number) =>
  layout.choices.findIndex((rect) => contains(rect, x, y));

const coverageSamples = 120;

export const coverage = (photo: Rect, screens: Rect[]) => {
  if (photo.width <= 0 || photo.height <= 0) {
    return 0;
  }
  let hits = 0;
  for (let row = 0; row < coverageSamples; row += 1) {
    for (let column = 0; column < coverageSamples; column += 1) {
      const x = photo.x + ((column + 0.5) / coverageSamples) * photo.width;
      const y = photo.y + ((row + 0.5) / coverageSamples) * photo.height;
      if (screens.some((screen) => contains(screen, x, y))) {
        hits += 1;
      }
    }
  }
  return hits / (coverageSamples * coverageSamples);
};
