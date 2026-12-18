type Context2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export const drawPattern = (ctx: Context2D, now: number) => {
  const { width, height } = ctx.canvas;
  const hue = (now / 40) % 360;
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, `hsl(${hue} 70% 35%)`);
  gradient.addColorStop(1, `hsl(${(hue + 120) % 360} 70% 35%)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "rgb(255 255 255 / 25%)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= width; x += 120) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = 0; y <= height; y += 120) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  const sweep = ((now % 4000) / 4000) * width;
  ctx.fillStyle = "rgb(255 255 255 / 85%)";
  ctx.fillRect(sweep - 12, 0, 24, height);

  const radius = Math.min(width, height) * 0.3;
  const angle = ((now % 2000) / 2000) * Math.PI * 2;
  ctx.fillStyle = "#ffb547";
  ctx.beginPath();
  ctx.arc(
    width / 2 + Math.cos(angle) * radius,
    height / 2 + Math.sin(angle) * radius,
    Math.min(width, height) * 0.06,
    0,
    Math.PI * 2,
  );
  ctx.fill();

  const clock = new Date(now);
  const text = `${clock.toLocaleTimeString("ja-JP", { hour12: false })}.${String(clock.getMilliseconds()).padStart(3, "0")}`;
  ctx.font = `700 ${Math.round(height / 8)}px ui-monospace, monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 8;
  ctx.strokeStyle = "#000";
  ctx.strokeText(text, width / 2, height / 2);
  ctx.fillStyle = "#fff";
  ctx.fillText(text, width / 2, height / 2);
};
