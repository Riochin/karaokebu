import { peekImage } from "#/pages/proto-visual-quiz/lib/image-cache.ts";
import {
  answerLayout,
  intersects,
  panelRect,
  photoRect,
} from "#/pages/proto-visual-quiz/lib/layout.ts";
import {
  isAnswering,
  panelColumns,
  panelProgress,
  panelRows,
  type QuizState,
} from "#/pages/proto-visual-quiz/model/quiz.ts";

import type { Rect, TileFrame } from "#/shared/lib/tiles/index.ts";

const panelColors = ["#c62828", "#2e7d32", "#1565c0", "#f9a825"];
const choiceColors = ["#1e88e5", "#e53935", "#43a047", "#fb8c00"];
const fontFamily = "system-ui, sans-serif";
const stripeGap = 8;

const fillText = (
  ctx: CanvasRenderingContext2D,
  text: string,
  options: { color: string; maxWidth: number; size: number; weight?: number; x: number; y: number },
) => {
  const weight = options.weight ?? 700;
  ctx.font = `${weight} ${options.size}px ${fontFamily}`;
  const measured = ctx.measureText(text).width;
  if (measured > options.maxWidth) {
    ctx.font = `${weight} ${(options.size * options.maxWidth) / measured}px ${fontFamily}`;
  }
  ctx.fillStyle = options.color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, options.x, options.y);
};

const drawCenteredMessage = (
  ctx: CanvasRenderingContext2D,
  screen: Rect,
  { color = "#fff", lines }: { color?: string; lines: string[] },
) => {
  const size = Math.min(screen.height / (lines.length + 2), 14);
  for (const [index, line] of lines.entries()) {
    fillText(ctx, line, {
      color,
      maxWidth: screen.width * 0.9,
      size: index === 0 ? size : size * 0.7,
      weight: index === 0 ? 700 : 400,
      x: screen.x + screen.width / 2,
      y: screen.y + screen.height / 2 + (index - (lines.length - 1) / 2) * size * 1.3,
    });
  }
};

const drawStripes = (ctx: CanvasRenderingContext2D, screen: Rect) => {
  ctx.fillStyle = "#2a2a2a";
  ctx.fillRect(screen.x, screen.y, screen.width, screen.height);
  ctx.strokeStyle = "#3a3a3a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  const start = Math.floor((screen.x + screen.y) / stripeGap) * stripeGap;
  for (
    let offset = start;
    offset < screen.x + screen.y + screen.width + screen.height;
    offset += stripeGap
  ) {
    ctx.moveTo(offset - screen.y, screen.y);
    ctx.lineTo(offset - screen.y - screen.height, screen.y + screen.height);
  }
  ctx.stroke();
};

const drawPanelCover = (
  ctx: CanvasRenderingContext2D,
  rect: Rect,
  { panel, progress }: { panel: number; progress: number },
) => {
  const scale = 1 - progress * progress;
  const width = rect.width * scale;
  const x = rect.x + (rect.width - width) / 2;
  const row = Math.floor(panel / panelColumns);
  const color = panelColors[(panel + row) % panelColors.length] ?? "#444";
  ctx.fillStyle = color;
  ctx.fillRect(x, rect.y, width, rect.height);
  ctx.strokeStyle = "rgb(0 0 0 / 50%)";
  ctx.lineWidth = 1;
  ctx.strokeRect(x, rect.y, width, rect.height);
  if (scale > 0.4) {
    fillText(ctx, String(panel + 1), {
      color: "rgb(255 255 255 / 85%)",
      maxWidth: width * 0.8,
      size: rect.height * 0.4,
      x: rect.x + rect.width / 2,
      y: rect.y + rect.height / 2,
    });
  }
};

const drawTimeBar = (ctx: CanvasRenderingContext2D, frame: TileFrame, quiz: QuizState) => {
  const { screen, time } = frame;
  const remaining = Math.max(0, quiz.revealEndsAt - time) / quiz.revealDuration;
  ctx.fillStyle = "rgb(0 0 0 / 50%)";
  ctx.fillRect(screen.x, screen.y, screen.width, 2.5);
  ctx.fillStyle = "#ffeb3b";
  ctx.fillRect(screen.x, screen.y, screen.width * remaining, 2.5);
};

const drawPhoto = (ctx: CanvasRenderingContext2D, frame: TileFrame, quiz: QuizState) => {
  const { screen, time } = frame;
  const image = peekImage(quiz.question.imageSrc);
  if (image === undefined || image === "loading") {
    drawCenteredMessage(ctx, screen, { lines: ["読み込み中…"] });
    return;
  }
  if (image === "error") {
    drawCenteredMessage(ctx, screen, {
      color: "#ff8a80",
      lines: ["画像を読み込めない", "URL かファイルを確かめる"],
    });
    return;
  }
  const photo = photoRect(quiz.photo, image.width / image.height);
  drawStripes(ctx, screen);
  ctx.save();
  ctx.beginPath();
  ctx.rect(photo.x, photo.y, photo.width, photo.height);
  ctx.clip();
  ctx.drawImage(image.source, photo.x, photo.y, photo.width, photo.height);
  ctx.restore();
  for (let panel = 0; panel < panelColumns * panelRows; panel += 1) {
    const rect = panelRect(photo, panel);
    const progress = panelProgress(quiz, panel, time);
    if (progress < 1 && intersects(rect, screen)) {
      drawPanelCover(ctx, rect, { panel, progress });
    }
  }
};

const drawDeviceTag = (ctx: CanvasRenderingContext2D, screen: Rect, deviceId: string) => {
  ctx.fillStyle = "rgb(0 0 0 / 55%)";
  ctx.fillRect(screen.x + screen.width - 16, screen.y + screen.height - 9, 14, 7);
  fillText(ctx, deviceId, {
    color: "#fff",
    maxWidth: 12,
    size: 5,
    x: screen.x + screen.width - 9,
    y: screen.y + screen.height - 5.5,
  });
};

const drawAnswer = (ctx: CanvasRenderingContext2D, frame: TileFrame, quiz: QuizState) => {
  const { screen } = frame;
  const deviceId = frame.device.id;
  const { choices, prompt } = quiz.question;
  const layout = answerLayout(screen, choices.length);
  const chosen = quiz.answers[deviceId];
  ctx.fillStyle = "#102040";
  ctx.fillRect(screen.x, screen.y, screen.width, screen.height);
  fillText(ctx, chosen === undefined ? `Q. ${prompt}` : "回答しました", {
    color: "#fff",
    maxWidth: layout.header.width,
    size: layout.header.height * 0.55,
    x: layout.header.x + layout.header.width / 2,
    y: layout.header.y + layout.header.height / 2,
  });
  for (const [index, rect] of layout.choices.entries()) {
    const dimmed = chosen !== undefined && chosen !== index;
    ctx.globalAlpha = dimmed ? 0.3 : 1;
    ctx.fillStyle = choiceColors[index % choiceColors.length] ?? "#555";
    ctx.beginPath();
    ctx.roundRect(rect.x, rect.y, rect.width, rect.height, Math.min(rect.height * 0.2, 4));
    ctx.fill();
    if (chosen === index) {
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    fillText(ctx, choices[index] ?? "", {
      color: "#fff",
      maxWidth: rect.width * 0.9,
      size: Math.min(rect.height * 0.45, 12),
      x: rect.x + rect.width / 2,
      y: rect.y + rect.height / 2,
    });
    ctx.globalAlpha = 1;
  }
  drawDeviceTag(ctx, screen, deviceId);
};

const drawResultBadge = (ctx: CanvasRenderingContext2D, frame: TileFrame, quiz: QuizState) => {
  const { screen } = frame;
  const deviceId = frame.device.id;
  const { answerIndex, choices } = quiz.question;
  const chosen = quiz.answers[deviceId];
  const correct = chosen === answerIndex;
  const bandHeight = Math.min(screen.height * 0.3, 20);
  const color =
    chosen === undefined
      ? "rgb(80 80 80 / 85%)"
      : correct
        ? "rgb(46 125 50 / 90%)"
        : "rgb(198 40 40 / 90%)";
  ctx.fillStyle = color;
  ctx.fillRect(screen.x, screen.y, screen.width, bandHeight);
  const label =
    chosen === undefined ? "未回答" : correct ? "○ 正解!" : `× 不正解 (${choices[chosen] ?? ""})`;
  fillText(ctx, `${label}  答え: ${choices[answerIndex] ?? ""}`, {
    color: "#fff",
    maxWidth: screen.width * 0.92,
    size: bandHeight * 0.5,
    x: screen.x + screen.width / 2,
    y: screen.y + bandHeight / 2,
  });
  drawDeviceTag(ctx, screen, deviceId);
};

export const drawQuiz = (ctx: CanvasRenderingContext2D, frame: TileFrame, quiz: QuizState) => {
  const { device, screen, time } = frame;
  ctx.fillStyle = "#111";
  ctx.fillRect(screen.x, screen.y, screen.width, screen.height);
  if (quiz.phase === "ready") {
    drawCenteredMessage(ctx, screen, { lines: ["ビジュアルクイズ", `${device.id} 準備 OK`] });
    return;
  }
  if (quiz.arranging) {
    drawCenteredMessage(ctx, screen, {
      color: "#ffcc80",
      lines: ["並べ替え中", "並べ終えたら「並べ直して OK」"],
    });
    return;
  }
  if (isAnswering(quiz, time)) {
    drawAnswer(ctx, frame, quiz);
    return;
  }
  drawPhoto(ctx, frame, quiz);
  if (quiz.phase === "result") {
    drawResultBadge(ctx, frame, quiz);
    return;
  }
  drawTimeBar(ctx, frame, quiz);
};
