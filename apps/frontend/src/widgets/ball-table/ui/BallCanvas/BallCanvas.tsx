import { useEffect, useRef } from "react";

import { flickVelocity, type PointerSample } from "#/widgets/ball-table/model/flick.ts";
import styles from "#/widgets/ball-table/ui/BallCanvas/BallCanvas.module.css";

import type { Vec } from "#/shared/lib/vector/index.ts";

type Props = {
  attachCanvas: (canvas: HTMLCanvasElement) => () => void;
  onFlick: (velocity: Vec) => void;
  mmPerPx: number;
};

export const BallCanvas = ({ attachCanvas, onFlick, mmPerPx }: Props) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const samplesRef = useRef<PointerSample[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    return canvas ? attachCanvas(canvas) : () => {};
  }, [attachCanvas]);

  const record = (event: React.PointerEvent<HTMLCanvasElement>) => {
    samplesRef.current = [
      ...samplesRef.current,
      { t: event.timeStamp, x: event.clientX, y: event.clientY },
    ].slice(-16);
  };

  return (
    <canvas
      ref={canvasRef}
      className={styles.canvas}
      aria-hidden="true"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        samplesRef.current = [];
        record(event);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          record(event);
        }
      }}
      onPointerUp={(event) => {
        record(event);
        const velocity = flickVelocity(samplesRef.current, mmPerPx);
        samplesRef.current = [];
        if (velocity) {
          onFlick(velocity);
        }
      }}
      onPointerCancel={() => {
        samplesRef.current = [];
      }}
    />
  );
};
