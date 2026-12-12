import {
  renderSampleFrame,
  type VideoFrameSource,
} from "#/pages/proto-video-puzzle/lib/video-source.ts";
import { screenBoundsOf, type CropRegion } from "#/pages/proto-video-puzzle/model/puzzle.ts";
import { screenRect, type Rect, type TileFrame } from "#/shared/lib/tiles/index.ts";

import type {
  VideoPuzzleSnapshot,
  VideoPuzzleStore,
} from "#/pages/proto-video-puzzle/model/puzzle-store.ts";

const fontFamily = "system-ui, sans-serif";

const resolveSource = (
  snapshot: VideoPuzzleSnapshot,
  cameraVideo: HTMLVideoElement | null,
  timeMs: number,
): VideoFrameSource | null => {
  if (snapshot.sceneId === "camera") {
    if (cameraVideo && cameraVideo.videoWidth > 0 && cameraVideo.videoHeight > 0) {
      return {
        height: cameraVideo.videoHeight,
        source: cameraVideo,
        width: cameraVideo.videoWidth,
      };
    }
    return null;
  }
  return renderSampleFrame(snapshot.sceneId, timeMs);
};

const drawCropIntoScreen = (
  ctx: CanvasRenderingContext2D,
  options: {
    crop: CropRegion;
    rotatedRelative: boolean;
    screen: Rect;
    source: VideoFrameSource;
  },
) => {
  const { crop, rotatedRelative, screen, source } = options;
  const srcX = crop.sx * source.width;
  const srcY = crop.sy * source.height;
  const srcW = Math.max(1, crop.sw * source.width);
  const srcH = Math.max(1, crop.sh * source.height);

  ctx.save();
  ctx.beginPath();
  ctx.rect(screen.x, screen.y, screen.width, screen.height);
  ctx.clip();
  if (rotatedRelative) {
    ctx.translate(screen.x + screen.width / 2, screen.y + screen.height / 2);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(
      source.source,
      srcX,
      srcY,
      srcW,
      srcH,
      -crop.targetWidth / 2,
      -crop.targetHeight / 2,
      crop.targetWidth,
      crop.targetHeight,
    );
  } else {
    ctx.drawImage(
      source.source,
      srcX,
      srcY,
      srcW,
      srcH,
      screen.x,
      screen.y,
      screen.width,
      screen.height,
    );
  }
  ctx.restore();
};

const toTablePoint = (
  local: { x: number; y: number },
  options: { crop: CropRegion; rotatedRelative: boolean; screen: Rect },
) => {
  const { crop, rotatedRelative, screen } = options;
  if (!rotatedRelative) {
    return { x: screen.x + local.x, y: screen.y + local.y };
  }
  const dx = local.x - crop.targetWidth / 2;
  const dy = local.y - crop.targetHeight / 2;
  return {
    x: screen.x + screen.width / 2 - dy,
    y: screen.y + screen.height / 2 + dx,
  };
};

const drawStrokePath = (
  ctx: CanvasRenderingContext2D,
  points: readonly { x: number; y: number }[],
  options: { color: string; crop: CropRegion; rotatedRelative: boolean; screen: Rect },
) => {
  if (points.length < 2) {
    return;
  }
  ctx.strokeStyle = options.color;
  ctx.lineWidth = 3.5;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (const [index, point] of points.entries()) {
    const tablePoint = toTablePoint(point, options);
    if (index === 0) {
      ctx.moveTo(tablePoint.x, tablePoint.y);
    } else {
      ctx.lineTo(tablePoint.x, tablePoint.y);
    }
  }
  ctx.stroke();
};

const drawEdgeHighlight = (
  ctx: CanvasRenderingContext2D,
  options: {
    color: string;
    crop: CropRegion;
    edge: "top" | "right" | "bottom" | "left";
    rotatedRelative: boolean;
    screen: Rect;
  },
) => {
  const { color, crop, edge, rotatedRelative, screen } = options;
  const edgeEndpoints = {
    bottom: [
      { x: 0, y: crop.targetHeight },
      { x: crop.targetWidth, y: crop.targetHeight },
    ],
    left: [
      { x: 0, y: 0 },
      { x: 0, y: crop.targetHeight },
    ],
    right: [
      { x: crop.targetWidth, y: 0 },
      { x: crop.targetWidth, y: crop.targetHeight },
    ],
    top: [
      { x: 0, y: 0 },
      { x: crop.targetWidth, y: 0 },
    ],
  }[edge];
  const p0 = toTablePoint(edgeEndpoints[0], { crop, rotatedRelative, screen });
  const p1 = toTablePoint(edgeEndpoints[1], { crop, rotatedRelative, screen });
  ctx.strokeStyle = color;
  ctx.lineWidth = 4.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  ctx.lineTo(p1.x, p1.y);
  ctx.stroke();
};

export const drawVideoPuzzle = (
  ctx: CanvasRenderingContext2D,
  frame: TileFrame,
  options: {
    activeSegment: { deviceId: string; points: { x: number; y: number }[] } | null;
    cameraVideo: HTMLVideoElement | null;
    snapshot: VideoPuzzleSnapshot;
  },
) => {
  const { device, screen, time } = frame;
  const { activeSegment, cameraVideo, snapshot } = options;
  const crop = snapshot.crops[device.id];

  ctx.fillStyle = "#0b1120";
  ctx.fillRect(screen.x, screen.y, screen.width, screen.height);

  if (!crop) {
    return;
  }

  const rotatedRelative = device.rotated !== crop.targetRotated;
  const source = resolveSource(snapshot, cameraVideo, time);
  if (source) {
    drawCropIntoScreen(ctx, { crop, rotatedRelative, screen, source });
  } else {
    ctx.fillStyle = "#e2e8f0";
    ctx.font = `700 8px ${fontFamily}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      snapshot.cameraStatus === "error" ? "カメラ未接続" : "カメラ起動中…",
      screen.x + screen.width / 2,
      screen.y + screen.height / 2,
    );
  }

  if (snapshot.phase === "tracing" || snapshot.phase === "judged") {
    const deviceSegments = snapshot.segments.filter((segment) => segment.deviceId === device.id);
    const livePaths =
      activeSegment?.deviceId === device.id
        ? [...deviceSegments.map((segment) => segment.points), activeSegment.points]
        : deviceSegments.map((segment) => segment.points);
    const color =
      snapshot.judgement === null ? "#38bdf8" : snapshot.judgement.passed ? "#4ade80" : "#fbbf24";
    for (const points of livePaths) {
      drawStrokePath(ctx, points, { color, crop, rotatedRelative, screen });
    }
  }

  if (snapshot.judgement) {
    for (const item of snapshot.judgement.crossings) {
      const color = item.ok ? "#22c55e" : "#ef4444";
      if (item.crossing.fromDeviceId === device.id) {
        drawEdgeHighlight(ctx, {
          color,
          crop,
          edge: item.crossing.fromEdge,
          rotatedRelative,
          screen,
        });
      }
      if (item.crossing.toDeviceId === device.id) {
        drawEdgeHighlight(ctx, {
          color,
          crop,
          edge: item.crossing.toEdge,
          rotatedRelative,
          screen,
        });
      }
    }

    if (snapshot.judgement.missingDeviceIds.includes(device.id)) {
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 3;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(screen.x + 2, screen.y + 2, screen.width - 4, screen.height - 4);
      ctx.setLineDash([]);
    }
  }

  if (snapshot.phase !== "arranging") {
    ctx.fillStyle = "rgb(15 23 42 / 72%)";
    ctx.fillRect(screen.x + 3, screen.y + 3, 18, 9);
    ctx.fillStyle = "#ffffff";
    ctx.font = `700 6px ${fontFamily}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(device.id, screen.x + 12, screen.y + 7.5);
  }
};

const drawHostPreview = (
  ctx: CanvasRenderingContext2D,
  options: {
    cameraVideo: HTMLVideoElement | null;
    canvasHeight: number;
    canvasWidth: number;
    snapshot: VideoPuzzleSnapshot;
    timeMs: number;
  },
) => {
  const { cameraVideo, canvasHeight, canvasWidth, snapshot, timeMs } = options;
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  const source = resolveSource(snapshot, cameraVideo, timeMs);
  if (source) {
    ctx.drawImage(source.source, 0, 0, canvasWidth, canvasHeight);
  }

  const bounds = screenBoundsOf(snapshot.targets);
  const scaleX = bounds.width > 0 ? canvasWidth / bounds.width : 1;
  const scaleY = bounds.height > 0 ? canvasHeight / bounds.height : 1;

  for (const target of snapshot.targets) {
    const screen = screenRect(target);
    const rx = (screen.x - bounds.x) * scaleX;
    const ry = (screen.y - bounds.y) * scaleY;
    const rw = screen.width * scaleX;
    const rh = screen.height * scaleY;
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(rx, ry, rw, rh);
    ctx.setLineDash([]);
    ctx.fillStyle = "rgb(15 23 42 / 75%)";
    ctx.fillRect(rx + 4, ry + 4, 34, 18);
    ctx.fillStyle = "#fde047";
    ctx.font = `700 12px ${fontFamily}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(target.id, rx + 21, ry + 13);
  }
};

export const mountHostPreviewCanvas = (canvas: HTMLCanvasElement, store: VideoPuzzleStore) => {
  const canvasWidth = 480;
  const canvasHeight = 270;
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;
  let frameId = 0;
  const render = (timeMs: number) => {
    const ctx = canvas.getContext("2d");
    if (ctx) {
      drawHostPreview(ctx, {
        cameraVideo: store.getCameraVideo(),
        canvasHeight,
        canvasWidth,
        snapshot: store.getSnapshot(),
        timeMs,
      });
    }
    frameId = requestAnimationFrame(render);
  };
  frameId = requestAnimationFrame(render);
  return () => {
    cancelAnimationFrame(frameId);
  };
};
