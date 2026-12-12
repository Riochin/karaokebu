import type { Rect } from "#/shared/lib/tiles/index.ts";

export type Question = {
  answerIndex: number;
  choices: string[];
  id: string;
  imageSrc: string;
  prompt: string;
};

export type PhotoAnchor = {
  centerX: number;
  centerY: number;
  longSide: number;
};

type QuizPhase = "ready" | "playing" | "result";

export type QuizState = {
  answers: Partial<Record<string, number>>;
  arranging: boolean;
  panelOrder: number[];
  phase: QuizPhase;
  photo: PhotoAnchor;
  question: Question;
  revealDuration: number;
  revealEndsAt: number;
  revealStartedAt: number;
  views: Rect[][];
};

export const panelColumns = 5;
export const panelRows = 5;
const panelCount = panelColumns * panelRows;
const flipDuration = 400;

const shuffledPanels = () => {
  const order = Array.from({ length: panelCount }, (_, index) => index);
  for (let index = order.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    const current = order[index] ?? 0;
    order[index] = order[swap] ?? 0;
    order[swap] = current;
  }
  return order;
};

const centerOf = (rect: Rect) => ({
  centerX: rect.x + rect.width / 2,
  centerY: rect.y + rect.height / 2,
});

export const readyQuiz = (question: Question): QuizState => ({
  answers: {},
  arranging: false,
  panelOrder: [],
  phase: "ready",
  photo: { centerX: 0, centerY: 0, longSide: 0 },
  question,
  revealDuration: 0,
  revealEndsAt: 0,
  revealStartedAt: 0,
  views: [],
});

export const startQuiz = (
  question: Question,
  options: { bounds: Rect; photoLongSide: number; revealDuration: number; screens: Rect[] },
  now: number,
): QuizState => ({
  answers: {},
  arranging: false,
  panelOrder: shuffledPanels(),
  phase: "playing",
  photo: { ...centerOf(options.bounds), longSide: options.photoLongSide },
  question,
  revealDuration: options.revealDuration,
  revealEndsAt: now + options.revealDuration,
  revealStartedAt: now,
  views: [options.screens],
});

export const isRevealing = (quiz: QuizState, time: number) =>
  quiz.phase === "playing" && time < quiz.revealEndsAt;

export const isAnswering = (quiz: QuizState, time: number) =>
  quiz.phase === "playing" && time >= quiz.revealEndsAt;

export const endReveal = (quiz: QuizState, now: number): QuizState => ({
  ...quiz,
  arranging: false,
  revealEndsAt: Math.min(quiz.revealEndsAt, now),
});

export const beginArranging = (quiz: QuizState): QuizState => ({ ...quiz, arranging: true });

export const commitArrangement = (quiz: QuizState, screens: Rect[]): QuizState => ({
  ...quiz,
  arranging: false,
  views: [...quiz.views, screens],
});

export const answerQuestion = (quiz: QuizState, deviceId: string, choice: number): QuizState =>
  deviceId in quiz.answers ? quiz : { ...quiz, answers: { ...quiz.answers, [deviceId]: choice } };

export const showResult = (quiz: QuizState, now: number): QuizState => ({
  ...endReveal(quiz, now),
  phase: "result",
});

const panelOpensAt = (quiz: QuizState, panel: number) => {
  const step = quiz.revealDuration / (panelCount + 1);
  return quiz.revealStartedAt + step * (quiz.panelOrder.indexOf(panel) + 1);
};

export const panelProgress = (quiz: QuizState, panel: number, time: number) => {
  if (quiz.phase === "result") {
    return 1;
  }
  const opensAt = panelOpensAt(quiz, panel);
  if (opensAt > quiz.revealEndsAt) {
    return 0;
  }
  return Math.min(1, Math.max(0, (time - opensAt) / flipDuration));
};

export const openedPanelCount = (quiz: QuizState, time: number) =>
  quiz.panelOrder.filter((panel) => panelProgress(quiz, panel, time) >= 1).length;
