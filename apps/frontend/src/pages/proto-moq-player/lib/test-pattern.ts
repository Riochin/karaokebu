export const TEST_PATTERN_SIZE = { height: 720, width: 1280 } as const;

const formatClock = (date: Date) =>
  `${date.toLocaleTimeString("ja-JP", { hour12: false })}.${String(date.getMilliseconds()).padStart(3, "0")}`;

export const attachClock = (element: HTMLElement) => {
  let frame = 0;
  const tick = () => {
    element.textContent = formatClock(new Date());
    frame = requestAnimationFrame(tick);
  };
  tick();
  return () => {
    cancelAnimationFrame(frame);
  };
};

const bars = ["#c0c0c0", "#c0c000", "#00c0c0", "#00c000", "#c000c0", "#c00000", "#0000c0"];

export const drawTestPattern = (ctx: CanvasRenderingContext2D, now: Date, frame: number) => {
  const { width, height } = TEST_PATTERN_SIZE;
  const barWidth = width / bars.length;
  const barHeight = height * 0.3;

  ctx.fillStyle = "#101010";
  ctx.fillRect(0, 0, width, height);
  for (const [index, color] of bars.entries()) {
    ctx.fillStyle = color;
    ctx.fillRect(index * barWidth, 0, Math.ceil(barWidth), barHeight);
  }

  const sweepX = (now.getMilliseconds() / 1000) * width;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(sweepX - 6, barHeight, 12, height - barHeight);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "700 120px ui-monospace, monospace";
  ctx.fillText(formatClock(now), width / 2, height * 0.58);
  ctx.font = "400 40px ui-monospace, monospace";
  ctx.fillStyle = "#b0b0b0";
  ctx.fillText(`frame ${frame}`, width / 2, height * 0.8);
  ctx.fillText("karaokebu MoQ test pattern", width / 2, height * 0.9);
};
