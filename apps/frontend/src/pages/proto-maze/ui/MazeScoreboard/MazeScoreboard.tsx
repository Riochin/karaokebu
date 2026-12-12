import { useEffect, useRef, type RefObject } from "react";

import { describePlayer } from "#/pages/proto-maze/lib/describe-player.ts";
import { playerPalette, type Game } from "#/pages/proto-maze/model/game.ts";
import styles from "#/pages/proto-maze/ui/MazeScoreboard/MazeScoreboard.module.css";

import type { Maze } from "#/pages/proto-maze/model/maze.ts";

type Props = {
  gameRef: RefObject<Game | null>;
  maze: Maze;
};

export const MazeScoreboard = ({ gameRef, maze }: Props) => {
  const linesRef = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    let frameId = 0;
    const render = (time: number) => {
      const game = gameRef.current;
      for (const [index, line] of linesRef.current.entries()) {
        if (line && game) {
          line.textContent = describePlayer({ game, maze }, index, time);
        }
      }
      frameId = requestAnimationFrame(render);
    };
    frameId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(frameId);
    };
  }, [gameRef, maze]);

  return (
    <ul className={styles.root} aria-live="off">
      {maze.starts.map((start, index) => (
        <li key={start} className={styles.item}>
          <span
            className={styles.swatch}
            style={{ background: playerPalette[index]?.color ?? "#fff" }}
          />
          <span
            ref={(element) => {
              linesRef.current[index] = element;
            }}
          />
        </li>
      ))}
    </ul>
  );
};
