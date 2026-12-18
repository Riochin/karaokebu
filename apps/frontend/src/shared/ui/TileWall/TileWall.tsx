import { useEffect, useMemo, useRef, useState } from "react";

import {
  bodyRect,
  deviceSpecs,
  screenRect,
  unionBounds,
  type PlacedDevice,
  type Rect,
  type TileFrame,
  type TilePointerEvent,
} from "#/shared/lib/tiles/index.ts";
import styles from "#/shared/ui/TileWall/TileWall.module.css";

type TileWallProps = {
  arranging?: boolean;
  devices: PlacedDevice[];
  draw: (ctx: CanvasRenderingContext2D, frame: TileFrame) => void;
  onDevicesChange?: (devices: PlacedDevice[]) => void;
  onPointer?: (event: TilePointerEvent) => void;
};

type View = {
  height: number;
  originX: number;
  originY: number;
  scale: number;
};

type Drag = {
  deviceId: string;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startX: number;
  startY: number;
  view: View;
};

type Tile = {
  body: Rect;
  device: PlacedDevice;
  screen: Rect;
};

const margin = 8;
const maxScale = 4;

const computeView = (bounds: Rect, containerWidth: number): View => {
  const scale = Math.min(maxScale, containerWidth / (bounds.width + margin * 2));
  return {
    height: (bounds.height + margin * 2) * scale,
    originX: bounds.x - margin,
    originY: bounds.y - margin,
    scale,
  };
};

const roundHalf = (value: number) => Math.round(value * 2) / 2;

const rotateInPlace = (device: PlacedDevice): PlacedDevice => {
  const before = bodyRect(device);
  const after = bodyRect({ ...device, rotated: !device.rotated });
  return {
    ...device,
    rotated: !device.rotated,
    x: roundHalf(device.x + (before.width - after.width) / 2),
    y: roundHalf(device.y + (before.height - after.height) / 2),
  };
};

export const TileWall = ({
  arranging = false,
  devices,
  draw,
  onDevicesChange,
  onPointer,
}: TileWallProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasesRef = useRef(new Map<string, HTMLCanvasElement>());
  const pressedRef = useRef(new Set<string>());
  const drawRef = useRef(draw);
  const onPointerRef = useRef(onPointer);
  const [containerWidth, setContainerWidth] = useState(0);
  const [drag, setDrag] = useState<Drag | null>(null);

  useEffect(() => {
    drawRef.current = draw;
    onPointerRef.current = onPointer;
  });

  useEffect(() => {
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setContainerWidth(entry.contentRect.width);
      }
    });
    if (containerRef.current) {
      observer.observe(containerRef.current);
    }
    return () => {
      observer.disconnect();
    };
  }, []);

  const tiles = useMemo<Tile[]>(
    () => devices.map((device) => ({ body: bodyRect(device), device, screen: screenRect(device) })),
    [devices],
  );
  const screens = useMemo(() => tiles.map((tile) => tile.screen), [tiles]);
  const bounds = useMemo(() => unionBounds(screens), [screens]);
  const liveView = useMemo(
    () => computeView(unionBounds(tiles.map((tile) => tile.body)), containerWidth),
    [tiles, containerWidth],
  );
  const view = drag?.view ?? liveView;

  useEffect(() => {
    const pixelRatio = view.scale * (window.devicePixelRatio || 1);
    let frameId = 0;
    const render = (time: number) => {
      for (const { device, screen } of tiles) {
        const canvas = canvasesRef.current.get(device.id);
        const ctx = canvas?.getContext("2d");
        if (canvas && ctx && pixelRatio > 0) {
          const width = Math.round(screen.width * pixelRatio);
          const height = Math.round(screen.height * pixelRatio);
          if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
          }
          ctx.setTransform(
            pixelRatio,
            0,
            0,
            pixelRatio,
            -screen.x * pixelRatio,
            -screen.y * pixelRatio,
          );
          ctx.clearRect(screen.x, screen.y, screen.width, screen.height);
          ctx.save();
          drawRef.current(ctx, { bounds, device, screen, screens, time });
          ctx.restore();
        }
      }
      frameId = requestAnimationFrame(render);
    };
    frameId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(frameId);
    };
  }, [tiles, screens, bounds, view.scale]);

  const emit = (
    type: TilePointerEvent["type"],
    tile: Tile,
    event: React.PointerEvent<HTMLCanvasElement>,
  ) => {
    const rect = event.currentTarget.getBoundingClientRect();
    onPointerRef.current?.({
      deviceId: tile.device.id,
      pointerId: event.pointerId,
      time: performance.now(),
      type,
      x: tile.screen.x + (event.clientX - rect.left) / view.scale,
      y: tile.screen.y + (event.clientY - rect.top) / view.scale,
    });
  };

  const pointerKey = (tile: Tile, event: React.PointerEvent) =>
    `${tile.device.id}:${event.pointerId}`;

  const press = (tile: Tile, event: React.PointerEvent<HTMLCanvasElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    const key = pointerKey(tile, event);
    if (pressedRef.current.has(key)) {
      return;
    }
    pressedRef.current.add(key);
    emit("down", tile, event);
  };

  const release = (tile: Tile, event: React.PointerEvent<HTMLCanvasElement>) => {
    if (pressedRef.current.delete(pointerKey(tile, event))) {
      emit("up", tile, event);
    }
  };

  const moveDevice = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }
    const x = roundHalf(drag.startX + (event.clientX - drag.startClientX) / drag.view.scale);
    const y = roundHalf(drag.startY + (event.clientY - drag.startClientY) / drag.view.scale);
    onDevicesChange?.(
      devices.map((device) => (device.id === drag.deviceId ? { ...device, x, y } : device)),
    );
  };

  const toggleRotation = (deviceId: string) => {
    onDevicesChange?.(
      devices.map((device) => (device.id === deviceId ? rotateInPlace(device) : device)),
    );
  };

  return (
    <div ref={containerRef} className={styles.root} style={{ height: view.height }}>
      {tiles.map((tile) => {
        const { body, device, screen } = tile;
        const spec = deviceSpecs[device.kind];
        return (
          <div
            key={device.id}
            className={arranging ? styles.deviceArranging : styles.device}
            style={{
              borderRadius: (spec.screenRadius + 2) * view.scale,
              height: body.height * view.scale,
              left: (body.x - view.originX) * view.scale,
              top: (body.y - view.originY) * view.scale,
              width: body.width * view.scale,
            }}
            {...(arranging && {
              "aria-label": `Move ${device.id} (double-click to rotate)`,
              onDoubleClick: () => {
                toggleRotation(device.id);
              },
              onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => {
                event.currentTarget.setPointerCapture(event.pointerId);
                setDrag({
                  deviceId: device.id,
                  pointerId: event.pointerId,
                  startClientX: event.clientX,
                  startClientY: event.clientY,
                  startX: device.x,
                  startY: device.y,
                  view: liveView,
                });
              },
              onPointerMove: moveDevice,
              onPointerUp: () => {
                setDrag(null);
              },
              role: "button",
              tabIndex: 0,
            })}
          >
            <canvas
              ref={(element) => {
                if (element) {
                  canvasesRef.current.set(device.id, element);
                }
              }}
              className={styles.screen}
              style={{
                borderRadius: spec.screenRadius * view.scale,
                height: screen.height * view.scale,
                left: (screen.x - body.x) * view.scale,
                pointerEvents: arranging ? "none" : "auto",
                top: (screen.y - body.y) * view.scale,
                width: screen.width * view.scale,
              }}
              onPointerCancel={(event) => {
                release(tile, event);
              }}
              onPointerDown={(event) => {
                press(tile, event);
              }}
              onPointerEnter={(event) => {
                if (event.buttons > 0) {
                  press(tile, event);
                }
              }}
              onPointerLeave={(event) => {
                release(tile, event);
              }}
              onPointerMove={(event) => {
                if (pressedRef.current.has(pointerKey(tile, event))) {
                  emit("move", tile, event);
                }
              }}
              onPointerUp={(event) => {
                release(tile, event);
              }}
            />
            {arranging && <span className={styles.label}>{device.id}</span>}
          </div>
        );
      })}
    </div>
  );
};
