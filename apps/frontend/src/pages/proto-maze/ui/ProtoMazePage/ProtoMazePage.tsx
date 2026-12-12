import { useEffect, useMemo, useRef, useState } from "react";

import { Link } from "react-router";

import { buildMaze } from "#/pages/proto-maze/lib/build-maze.ts";
import { drawMaze } from "#/pages/proto-maze/lib/draw-maze.ts";
import { summarizeMaze } from "#/pages/proto-maze/lib/summarize-maze.ts";
import {
  createGame,
  movePointer,
  pressPointer,
  releasePointer,
  type Game,
} from "#/pages/proto-maze/model/game.ts";
import { MazeScoreboard } from "#/pages/proto-maze/ui/MazeScoreboard/index.ts";
import styles from "#/pages/proto-maze/ui/ProtoMazePage/ProtoMazePage.module.css";
import {
  bodyRect,
  layoutPresets,
  screenRect,
  unionBounds,
  type DeviceKind,
  type PlacedDevice,
  type TilePointerEvent,
} from "#/shared/lib/tiles/index.ts";
import { TileWall } from "#/shared/ui/TileWall/index.ts";

const cellSizes = [8, 10, 12, 15];
const playerCounts = [
  { label: "1 人 (端から端へ)", value: 1 },
  { label: "2 人対戦 (両端から真ん中へ)", value: 2 },
];

const toSeed = (text: string) => {
  const value = Math.trunc(Number(text));
  return Number.isFinite(value) ? Math.max(0, value) : 0;
};

const nextDeviceId = (devices: PlacedDevice[], kind: DeviceKind) => {
  const prefix = kind === "tablet" ? "t" : "p";
  const used = new Set(devices.map((device) => device.id));
  let index = 1;
  while (used.has(`${prefix}${index}`)) {
    index += 1;
  }
  return `${prefix}${index}`;
};

export const ProtoMazePage = () => {
  const [presetId, setPresetId] = useState(layoutPresets[0]?.id ?? "");
  const [devices, setDevices] = useState<PlacedDevice[]>(() => layoutPresets[0]?.devices ?? []);
  const [arranging, setArranging] = useState(false);
  const [cellSize, setCellSize] = useState(10);
  const [players, setPlayers] = useState(2);
  const [seed, setSeed] = useState(1);
  const [showRoutes, setShowRoutes] = useState(false);
  const gameRef = useRef<Game | null>(null);

  const maze = useMemo(
    () =>
      buildMaze({ cellSize, players, screens: devices.map((device) => screenRect(device)), seed }),
    [cellSize, devices, players, seed],
  );
  const summary = useMemo(() => summarizeMaze(maze), [maze]);
  const routeLengths = summary.lengths.map((length) => `${length} マス`).join("・");
  const routeCrossings = summary.crossings.map((count) => `${count} 回`).join("・");

  useEffect(() => {
    gameRef.current = createGame(maze);
  }, [maze]);

  const choosePreset = (id: string) => {
    setPresetId(id);
    setDevices(layoutPresets.find((preset) => preset.id === id)?.devices ?? []);
  };

  const addDevice = (kind: DeviceKind) => {
    const bounds = unionBounds(devices.map((device) => bodyRect(device)));
    setDevices([
      ...devices,
      {
        id: nextDeviceId(devices, kind),
        kind,
        rotated: false,
        x: bounds.x + bounds.width + 1,
        y: bounds.y,
      },
    ]);
  };

  const handlePointer = (event: TilePointerEvent) => {
    const game = gameRef.current;
    if (!game) {
      return;
    }
    const input = {
      key: `${event.deviceId}:${event.pointerId}`,
      time: event.time,
      x: event.x,
      y: event.y,
    };
    if (event.type === "down") {
      pressPointer(game, maze, input);
      return;
    }
    movePointer(game, maze, input);
    if (event.type === "up") {
      releasePointer(game, input.key);
    }
  };

  return (
    <main className={styles.root}>
      <h1 className={styles.title}>迷路</h1>
      <p className={styles.lead}>
        並べた画面の外形いっぱいに迷路ができる。S から指でなぞって G を目指す。端末の境目 (水色の口)
        では指を離し、隣の端末の続きのマスからなぞり直す。
      </p>

      <div className={styles.controls}>
        <label className={styles.field}>
          並べ方
          <select
            value={presetId}
            onChange={(event) => {
              choosePreset(event.target.value);
            }}
          >
            {layoutPresets.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          aria-pressed={arranging}
          onClick={() => {
            setArranging(!arranging);
          }}
        >
          {arranging ? "並べ替えを終える" : "並べ替える"}
        </button>
        <button
          type="button"
          onClick={() => {
            addDevice("phone");
          }}
        >
          スマホを足す
        </button>
        <button
          type="button"
          onClick={() => {
            addDevice("tablet");
          }}
        >
          タブレットを足す
        </button>
        <button
          type="button"
          disabled={devices.length === 0}
          onClick={() => {
            setDevices(devices.slice(0, -1));
          }}
        >
          1 台減らす
        </button>
      </div>

      <div className={styles.controls}>
        <label className={styles.field}>
          人数
          <select
            value={players}
            onChange={(event) => {
              setPlayers(Number(event.target.value));
            }}
          >
            {playerCounts.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          マスの大きさ
          <select
            value={cellSize}
            onChange={(event) => {
              setCellSize(Number(event.target.value));
            }}
          >
            {cellSizes.map((size) => (
              <option key={size} value={size}>
                {size} mm
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          種
          <input
            className={styles.seed}
            type="number"
            min={0}
            value={seed}
            onChange={(event) => {
              setSeed(toSeed(event.target.value));
            }}
          />
        </label>
        <button
          type="button"
          onClick={() => {
            setSeed(seed + 1);
          }}
        >
          別の迷路
        </button>
        <button
          type="button"
          onClick={() => {
            gameRef.current = createGame(maze);
          }}
        >
          やり直す
        </button>
        <label className={styles.field}>
          <input
            type="checkbox"
            checked={showRoutes}
            onChange={(event) => {
              setShowRoutes(event.target.checked);
            }}
          />
          答えを見る
        </label>
      </div>

      <p className={styles.stats}>
        {devices.length} 台 / 迷路のマス {summary.cells} / 最短ルート {routeLengths} /
        端末をまたぐ回数 {routeCrossings}
        {summary.unconnectedScreens > 0 &&
          ` / 離れすぎて迷路につながらない端末 ${summary.unconnectedScreens} 台`}
      </p>

      <MazeScoreboard gameRef={gameRef} maze={maze} />

      <p className={styles.hint}>
        {arranging
          ? "端末をドラッグで動かす。ダブルクリックで縦横を切り替える。動かすたびに迷路を作り直す"
          : "自分の色の丸をつかんでなぞる。点滅しているマスが次に指を置く場所"}
      </p>

      <TileWall
        arranging={arranging}
        devices={devices}
        draw={(ctx, frame) => {
          drawMaze(ctx, frame, { game: gameRef.current, maze, showRoutes });
        }}
        onDevicesChange={setDevices}
        onPointer={handlePointer}
      />

      <Link to="/proto">プロトタイプ一覧へ</Link>
    </main>
  );
};
