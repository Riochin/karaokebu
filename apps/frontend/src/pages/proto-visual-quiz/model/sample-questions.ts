import type { Question } from "#/pages/proto-visual-quiz/model/quiz.ts";

export const sampleQuestions: Question[] = [
  {
    answerIndex: 0,
    choices: ["富士山", "マッターホルン", "キリマンジャロ", "桜島"],
    id: "sample-mountain",
    imageSrc: "sample:mountain",
    prompt: "この山は?",
  },
  {
    answerIndex: 2,
    choices: ["トマト", "イチゴ", "スイカ", "ピザ"],
    id: "sample-watermelon",
    imageSrc: "sample:watermelon",
    prompt: "これは何?",
  },
];
