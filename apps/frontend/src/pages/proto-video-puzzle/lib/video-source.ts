import type { VideoSceneId } from "#/pages/proto-video-puzzle/model/puzzle.ts";

const SOURCE_SIZE = {
  height: 540,
  width: 960,
} as const;

const drawCityTrain = (ctx: CanvasRenderingContext2D, timeSec: number) => {
  const { height, width } = SOURCE_SIZE;
  const sky = ctx.createLinearGradient(0, 0, 0, height * 0.62);
  sky.addColorStop(0, "#1d4ed8");
  sky.addColorStop(0.55, "#38bdf8");
  sky.addColorStop(1, "#fef08a");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height * 0.62);

  ctx.fillStyle = "#fde047";
  ctx.beginPath();
  ctx.arc(820, 96, 46, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgb(255 255 255 / 88%)";
  for (let i = 0; i < 5; i += 1) {
    const cx = ((i * 220 + timeSec * (18 + i * 5)) % (width + 180)) - 90;
    const cy = 62 + (i % 3) * 44;
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.arc(cx + 28, cy - 10, 32, 0, Math.PI * 2);
    ctx.arc(cx + 58, cy, 24, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(155, 220);
  ctx.strokeStyle = "#f43f5e";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, 92, 0, Math.PI * 2);
  ctx.stroke();
  for (let spoke = 0; spoke < 8; spoke += 1) {
    const angle = timeSec * 0.6 + (spoke * Math.PI) / 4;
    ctx.strokeStyle = "#fb7185";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(angle) * 92, Math.sin(angle) * 92);
    ctx.stroke();
    ctx.fillStyle = spoke % 2 === 0 ? "#fde047" : "#34d399";
    ctx.fillRect(Math.cos(angle) * 92 - 10, Math.sin(angle) * 92 - 8, 20, 16);
  }
  ctx.restore();

  const buildings = [
    [290, 190, 74, 150, "#334155"],
    [378, 130, 88, 210, "#475569"],
    [480, 175, 76, 165, "#1e293b"],
    [575, 115, 92, 225, "#3b82f6"],
    [682, 165, 82, 175, "#475569"],
    [780, 205, 110, 135, "#334155"],
  ] as const;
  for (const [bx, by, bw, bh, color] of buildings) {
    ctx.fillStyle = color;
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = "#fef08a";
    for (let wy = by + 16; wy < by + bh - 20; wy += 24) {
      for (let wx = bx + 12; wx < bx + bw - 14; wx += 22) {
        ctx.fillRect(wx, wy, 10, 14);
      }
    }
  }

  ctx.fillStyle = "#16a34a";
  ctx.fillRect(0, 326, width, 64);
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 344, width, 16);
  ctx.fillStyle = "#cbd5e1";
  for (let rx = 0; rx < width; rx += 26) {
    ctx.fillRect(rx, 356, 14, 5);
  }

  const trainSpan = width + 680;
  const trainX = ((timeSec * 195) % trainSpan) - 520;
  const carColors = ["#ef4444", "#f97316", "#eab308", "#22c55e"];
  for (let car = 0; car < 4; car += 1) {
    const cx = trainX + car * 126;
    ctx.fillStyle = carColors[car % carColors.length] ?? "#ef4444";
    ctx.beginPath();
    ctx.roundRect(cx, 286, 116, 62, 12);
    ctx.fill();
    ctx.fillStyle = "#e0f2fe";
    for (let w = 0; w < 3; w += 1) {
      ctx.fillRect(cx + 14 + w * 32, 300, 22, 22);
    }
    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(cx + 26, 350, 10, 0, Math.PI * 2);
    ctx.arc(cx + 90, 350, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  const river = ctx.createLinearGradient(0, 390, 0, height);
  river.addColorStop(0, "#0284c7");
  river.addColorStop(1, "#0c4a6e");
  ctx.fillStyle = river;
  ctx.fillRect(0, 390, width, height - 390);

  ctx.strokeStyle = "rgb(186 230 253 / 55%)";
  ctx.lineWidth = 4;
  for (let row = 0; row < 4; row += 1) {
    const wy = 418 + row * 32;
    ctx.beginPath();
    for (let x = 0; x <= width; x += 24) {
      const y = wy + Math.sin(x * 0.025 + timeSec * 3.2 + row) * 7;
      if (x === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
  }

  const boatX = width - ((timeSec * 85) % (width + 180)) + 90;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(boatX - 42, 466);
  ctx.lineTo(boatX + 42, 466);
  ctx.lineTo(boatX + 26, 488);
  ctx.lineTo(boatX - 26, 488);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#fb7185";
  ctx.beginPath();
  ctx.moveTo(boatX, 412);
  ctx.lineTo(boatX + 34, 462);
  ctx.lineTo(boatX, 462);
  ctx.closePath();
  ctx.fill();
};

const drawMotionStage = (ctx: CanvasRenderingContext2D, timeSec: number) => {
  const { height, width } = SOURCE_SIZE;
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, "#0f172a");
  bg.addColorStop(0.5, "#1e1b4b");
  bg.addColorStop(1, "#172554");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "rgb(148 163 184 / 22%)";
  ctx.lineWidth = 2;
  const gridShift = (timeSec * 42) % 80;
  for (let x = -80 + gridShift; x < width + 80; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y < height; y += 80) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  const ribbonColors = ["#f43f5e", "#38bdf8", "#facc15", "#4ade80"];
  for (let r = 0; r < ribbonColors.length; r += 1) {
    ctx.strokeStyle = ribbonColors[r] ?? "#fff";
    ctx.lineWidth = 14;
    ctx.beginPath();
    for (let x = 0; x <= width; x += 18) {
      const y =
        height / 2 +
        Math.sin(x * 0.009 + timeSec * (1.7 + r * 0.3) + r * 1.4) * (120 + r * 26) +
        Math.cos(x * 0.004 - timeSec) * 45;
      if (x === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
  }

  const centerX = width / 2;
  const centerY = height / 2;
  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(centerX, centerY, 175, 0, Math.PI * 2);
  ctx.stroke();

  const handAngle = timeSec * 1.1;
  ctx.strokeStyle = "#fde047";
  ctx.lineWidth = 10;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(centerX, centerY);
  ctx.lineTo(centerX + Math.cos(handAngle) * 165, centerY + Math.sin(handAngle) * 165);
  ctx.stroke();

  for (let orb = 0; orb < 6; orb += 1) {
    const angle = timeSec * 0.9 + (orb * Math.PI) / 3;
    const ox = centerX + Math.cos(angle) * 310;
    const oy = centerY + Math.sin(angle * 1.5) * 190;
    ctx.fillStyle = ribbonColors[orb % ribbonColors.length] ?? "#fff";
    ctx.beginPath();
    ctx.arc(ox, oy, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0f172a";
    ctx.font = "700 28px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(orb + 1), ox, oy);
  }
};

const drawAquarium = (ctx: CanvasRenderingContext2D, timeSec: number) => {
  const { height, width } = SOURCE_SIZE;
  const water = ctx.createLinearGradient(0, 0, 0, height);
  water.addColorStop(0, "#0ea5e9");
  water.addColorStop(0.55, "#0369a1");
  water.addColorStop(1, "#082f49");
  ctx.fillStyle = water;
  ctx.fillRect(0, 0, width, height);

  for (let ray = 0; ray < 5; ray += 1) {
    const rx = 120 + ray * 200 + Math.sin(timeSec + ray) * 28;
    ctx.fillStyle = "rgb(224 242 254 / 12%)";
    ctx.beginPath();
    ctx.moveTo(rx - 30, 0);
    ctx.lineTo(rx + 30, 0);
    ctx.lineTo(rx + 120, height);
    ctx.lineTo(rx - 80, height);
    ctx.closePath();
    ctx.fill();
  }

  for (let kelp = 0; kelp < 14; kelp += 1) {
    const kx = 40 + kelp * 70;
    ctx.strokeStyle = kelp % 2 === 0 ? "#16a34a" : "#15803d";
    ctx.lineWidth = 14;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(kx, height);
    ctx.quadraticCurveTo(
      kx + Math.sin(timeSec * 2 + kelp) * 32,
      height - 110,
      kx + Math.cos(timeSec * 1.6 + kelp) * 24,
      height - 180 - (kelp % 3) * 35,
    );
    ctx.stroke();
  }

  const mantaX = ((timeSec * 120) % (width + 360)) - 180;
  const mantaY = 170 + Math.sin(timeSec * 2.2) * 38;
  ctx.fillStyle = "#1e293b";
  ctx.beginPath();
  ctx.moveTo(mantaX + 95, mantaY);
  ctx.quadraticCurveTo(mantaX, mantaY - 95, mantaX - 80, mantaY);
  ctx.quadraticCurveTo(mantaX, mantaY + 95, mantaX + 95, mantaY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(mantaX - 75, mantaY);
  ctx.lineTo(mantaX - 155, mantaY + Math.sin(timeSec * 4) * 16);
  ctx.stroke();

  const fishPalette = ["#fb923c", "#facc15", "#f43f5e", "#a78bfa", "#34d399"];
  for (let f = 0; f < 9; f += 1) {
    const dir = f % 2 === 0 ? 1 : -1;
    const speed = 95 + (f % 4) * 28;
    const span = width + 220;
    const raw = (timeSec * speed + f * 137) % span;
    const fx = dir === 1 ? raw - 110 : width + 110 - raw;
    const fy = 90 + f * 48 + Math.sin(timeSec * 3 + f) * 16;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.scale(dir, 1);
    ctx.fillStyle = fishPalette[f % fishPalette.length] ?? "#fb923c";
    ctx.beginPath();
    ctx.ellipse(0, 0, 38, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-34, 0);
    ctx.lineTo(-56, -18);
    ctx.lineTo(-56, 18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(16, -5, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(18, -5, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.strokeStyle = "rgb(224 242 254 / 60%)";
  ctx.lineWidth = 3;
  for (let b = 0; b < 18; b += 1) {
    const bx = (b * 173) % width;
    const by = height - ((timeSec * (50 + (b % 5) * 14) + b * 67) % height);
    ctx.beginPath();
    ctx.arc(bx + Math.sin(timeSec * 3 + b) * 8, by, 6 + (b % 4) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }
};

export type VideoFrameSource = {
  height: number;
  source: CanvasImageSource;
  width: number;
};

let bufferCanvas: HTMLCanvasElement | null = null;
let lastFrameKey = "";

export const renderSampleFrame = (
  sceneId: Exclude<VideoSceneId, "camera">,
  timeMs: number,
): VideoFrameSource | null => {
  if (typeof document === "undefined") {
    return null;
  }
  if (!bufferCanvas) {
    bufferCanvas = document.createElement("canvas");
    bufferCanvas.width = SOURCE_SIZE.width;
    bufferCanvas.height = SOURCE_SIZE.height;
  }
  const key = `${sceneId}:${Math.round(timeMs)}`;
  if (key !== lastFrameKey) {
    const ctx = bufferCanvas.getContext("2d");
    if (ctx) {
      const timeSec = timeMs / 1000;
      if (sceneId === "city-train") {
        drawCityTrain(ctx, timeSec);
      } else if (sceneId === "motion-stage") {
        drawMotionStage(ctx, timeSec);
      } else {
        drawAquarium(ctx, timeSec);
      }
      lastFrameKey = key;
    }
  }
  return {
    height: SOURCE_SIZE.height,
    source: bufferCanvas,
    width: SOURCE_SIZE.width,
  };
};
