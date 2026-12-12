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
  phase: QuizPhase;
  photo: PhotoAnchor;
  question: Question;
  revealDuration: number;
  revealEndsAt: number;
  revealStartedAt: number;
  screensOpenedAt: number;
  views: Rect[][];
};

const flipDuration = 450;
const flipStagger = 250;

const centerOf = (rect: Rect) => ({
  centerX: rect.x + rect.width / 2,
  centerY: rect.y + rect.height / 2,
});

export const readyQuiz = (question: Question): QuizState => ({
  answers: {},
  arranging: false,
  phase: "ready",
  photo: { centerX: 0, centerY: 0, longSide: 0 },
  question,
  revealDuration: 0,
  revealEndsAt: 0,
  revealStartedAt: 0,
  screensOpenedAt: 0,
  views: [],
});

export const startQuiz = (
  question: Question,
  options: { bounds: Rect; photoLongSide: number; revealDuration: number; screens: Rect[] },
  now: number,
): QuizState => ({
  answers: {},
  arranging: false,
  phase: "playing",
  photo: { ...centerOf(options.bounds), longSide: options.photoLongSide },
  question,
  revealDuration: options.revealDuration,
  revealEndsAt: now + options.revealDuration,
  revealStartedAt: now,
  screensOpenedAt: now,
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

export const commitArrangement = (quiz: QuizState, screens: Rect[], now: number): QuizState => ({
  ...quiz,
  arranging: false,
  screensOpenedAt: now,
  views: [...quiz.views, screens],
});

export const answerQuestion = (quiz: QuizState, deviceId: string, choice: number): QuizState =>
  deviceId in quiz.answers ? quiz : { ...quiz, answers: { ...quiz.answers, [deviceId]: choice } };

export const showResult = (quiz: QuizState, now: number): QuizState => ({
  ...endReveal(quiz, now),
  phase: "result",
});

export const screenOpenProgress = (quiz: QuizState, order: number, time: number) => {
  if (quiz.phase === "result") {
    return 1;
  }
  const opensAt = quiz.screensOpenedAt + order * flipStagger;
  return Math.min(1, Math.max(0, (time - opensAt) / flipDuration));
};
