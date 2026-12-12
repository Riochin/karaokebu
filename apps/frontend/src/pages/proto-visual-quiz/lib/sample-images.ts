const width = 1200;
const height = 900;

const drawMountain = (ctx: CanvasRenderingContext2D) => {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#4aa3e8");
  sky.addColorStop(0.7, "#cfe9fb");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "#e8452c";
  ctx.beginPath();
  ctx.arc(960, 170, 90, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#fff";
  for (const [x, y, r] of [
    [180, 160, 50],
    [240, 140, 60],
    [300, 165, 45],
    [700, 110, 35],
    [745, 95, 45],
  ] as const) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = "#3f5f8f";
  ctx.beginPath();
  ctx.moveTo(-50, 760);
  ctx.lineTo(500, 240);
  ctx.lineTo(700, 240);
  ctx.lineTo(1250, 760);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#fbfdff";
  ctx.beginPath();
  ctx.moveTo(500, 240);
  ctx.lineTo(700, 240);
  ctx.lineTo(820, 352);
  ctx.lineTo(770, 330);
  ctx.lineTo(730, 380);
  ctx.lineTo(680, 335);
  ctx.lineTo(630, 395);
  ctx.lineTo(580, 340);
  ctx.lineTo(530, 385);
  ctx.lineTo(470, 330);
  ctx.lineTo(420, 360);
  ctx.lineTo(380, 352);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#3f8f3f";
  ctx.fillRect(0, 740, width, height - 740);
  ctx.fillStyle = "#2f6f2f";
  for (let x = 20; x < width; x += 70) {
    ctx.beginPath();
    ctx.moveTo(x, 760);
    ctx.lineTo(x + 30, 680);
    ctx.lineTo(x + 60, 760);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = "#6fb6e6";
  ctx.fillRect(0, 800, width, height - 800);
};

const drawWatermelon = (ctx: CanvasRenderingContext2D) => {
  ctx.fillStyle = "#fff4c9";
  ctx.fillRect(0, 0, width, height);

  const centerX = width / 2;
  const centerY = 260;
  const layers = [
    { color: "#2f7d32", radius: 560 },
    { color: "#9ccc65", radius: 520 },
    { color: "#f4f8e0", radius: 500 },
    { color: "#e53935", radius: 470 },
  ];
  for (const layer of layers) {
    ctx.fillStyle = layer.color;
    ctx.beginPath();
    ctx.arc(centerX, centerY, layer.radius, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = "#1b5e20";
  ctx.lineWidth = 14;
  for (let angle = 0.15; angle < Math.PI; angle += 0.28) {
    ctx.beginPath();
    ctx.arc(centerX, centerY, 545, angle, angle + 0.12);
    ctx.stroke();
  }

  ctx.fillStyle = "#1a1a1a";
  for (let ring = 1; ring <= 3; ring += 1) {
    const radius = ring * 120;
    for (let angle = 0.25; angle < Math.PI - 0.1; angle += 0.5 / ring) {
      const x = centerX + Math.cos(angle) * radius;
      const y = centerY + Math.sin(angle) * radius;
      ctx.beginPath();
      ctx.ellipse(x, y, 10, 18, angle - Math.PI / 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
};

const painters = new Map<string, (ctx: CanvasRenderingContext2D) => void>([
  ["sample:mountain", drawMountain],
  ["sample:watermelon", drawWatermelon],
]);

export const isSampleImage = (src: string) => painters.has(src);

export const paintSampleImage = (src: string) => {
  const paint = painters.get(src);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (paint && ctx) {
    paint(ctx);
  }
  return canvas;
};
