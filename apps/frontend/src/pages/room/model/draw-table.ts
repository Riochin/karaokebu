import { PHYSICS } from "#/pages/room/model/physics.ts";

import type { Opening, Vec } from "#/pages/room/model/geometry.ts";

import type { Device } from "room-protocol";

export const readTableColors = (element: Element) => {
  const style = getComputedStyle(element);
  const read = (name: string) => style.getPropertyValue(name).trim();
  return {
    background: read("--color-ground"),
    ball: read("--color-accent"),
    ballEdge: read("--color-ball-edge"),
    opening: read("--color-opening"),
    trail: read("--color-ball-trail"),
  };
};

export const drawTable = (
  canvas: HTMLCanvasElement,
  frame: {
    colors: ReturnType<typeof readTableColors>;
    device: Device;
    mmPerPx: number;
    openings: readonly Opening[];
    ball: Vec | null;
    trail: readonly Vec[];
  },
) => {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  const dpr = window.devicePixelRatio || 1;
  const width = Math.round(canvas.clientWidth * dpr);
  const height = Math.round(canvas.clientHeight * dpr);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const { colors } = frame;
  const pxPerMm = 1 / frame.mmPerPx;
  const toPx = (p: Vec): Vec => ({
    x: (p.x + frame.device.widthMm / 2) * pxPerMm,
    y: (p.y + frame.device.heightMm / 2) * pxPerMm,
  });

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, canvas.clientWidth, canvas.clientHeight);

  ctx.strokeStyle = colors.opening;
  ctx.lineWidth = 6;
  for (const opening of frame.openings) {
    const half = { x: frame.device.widthMm / 2, y: frame.device.heightMm / 2 };
    const [a, b] =
      opening.edge === "left" || opening.edge === "right"
        ? [
            { x: opening.edge === "left" ? -half.x : half.x, y: opening.from },
            { x: opening.edge === "left" ? -half.x : half.x, y: opening.to },
          ]
        : [
            { x: opening.from, y: opening.edge === "top" ? -half.y : half.y },
            { x: opening.to, y: opening.edge === "top" ? -half.y : half.y },
          ];
    const pa = toPx(a);
    const pb = toPx(b);
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.stroke();
  }

  const radiusPx = PHYSICS.radiusMm * pxPerMm;
  ctx.fillStyle = colors.trail;
  for (const [i, point] of frame.trail.entries()) {
    const p = toPx(point);
    ctx.beginPath();
    ctx.arc(p.x, p.y, (radiusPx * (i + 1)) / frame.trail.length, 0, Math.PI * 2);
    ctx.fill();
  }

  if (frame.ball) {
    const p = toPx(frame.ball);
    ctx.fillStyle = colors.ball;
    ctx.strokeStyle = colors.ballEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radiusPx, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
};
