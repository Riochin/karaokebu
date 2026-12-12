import { useEffect, useRef } from "react";

import { peekImage } from "#/pages/proto-visual-quiz/lib/image-cache.ts";
import { coverage, photoRect } from "#/pages/proto-visual-quiz/lib/layout.ts";
import styles from "#/pages/proto-visual-quiz/ui/QuizOverview/QuizOverview.module.css";

import type { QuizState } from "#/pages/proto-visual-quiz/model/quiz.ts";

type Props = {
  quiz: QuizState;
};

const canvasWidth = 640;
const viewColors = ["#fff", "#ffeb3b", "#4dd0e1", "#f48fb1", "#aed581"];

const toPercent = (value: number) => `${Math.round(value * 100)}%`;

export const QuizOverview = ({ quiz }: Props) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const image = peekImage(quiz.question.imageSrc);
  const loaded = typeof image === "object" ? image : undefined;
  const photo = photoRect(quiz.photo, loaded ? loaded.width / loaded.height : undefined);
  const firstView = quiz.views[0] ?? [];
  const allScreens = quiz.views.flat();

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || photo.width <= 0) {
      return;
    }
    const margin = photo.width * 0.05;
    const scale = canvasWidth / (photo.width + margin * 2);
    canvas.width = canvasWidth;
    canvas.height = Math.round((photo.height + margin * 2) * scale);
    ctx.setTransform(scale, 0, 0, scale, (margin - photo.x) * scale, (margin - photo.y) * scale);
    ctx.fillStyle = "#222";
    ctx.fillRect(
      photo.x - margin,
      photo.y - margin,
      photo.width + margin * 2,
      photo.height + margin * 2,
    );
    if (loaded) {
      ctx.drawImage(loaded.source, photo.x, photo.y, photo.width, photo.height);
    }
    ctx.fillStyle = "rgb(0 0 0 / 55%)";
    ctx.fillRect(photo.x, photo.y, photo.width, photo.height);
    for (const screens of quiz.views) {
      for (const screen of screens) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(screen.x, screen.y, screen.width, screen.height);
        ctx.clip();
        if (loaded) {
          ctx.drawImage(loaded.source, photo.x, photo.y, photo.width, photo.height);
        }
        ctx.restore();
      }
    }
    for (const [index, screens] of quiz.views.entries()) {
      ctx.strokeStyle = viewColors[index % viewColors.length] ?? "#fff";
      ctx.lineWidth = 2 / scale;
      ctx.setLineDash(index === 0 ? [] : [6 / scale, 4 / scale]);
      for (const screen of screens) {
        ctx.strokeRect(screen.x, screen.y, screen.width, screen.height);
      }
    }
    ctx.setLineDash([]);
  }, [loaded, photo.height, photo.width, photo.x, photo.y, quiz.views]);

  return (
    <figure className={styles.root}>
      <canvas ref={canvasRef} className={styles.canvas} />
      <figcaption className={styles.caption}>
        写真の全体。明るいところが画面に映った範囲 (実線が最初の並べ方、点線が並べ直したあと)。
        最初の並べ方で {toPercent(coverage(photo, firstView))}、並べ直しを含めて{" "}
        {toPercent(coverage(photo, allScreens))} が見えた (並べ直し {quiz.views.length - 1} 回)
      </figcaption>
    </figure>
  );
};
