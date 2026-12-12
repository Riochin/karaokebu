import { useEffect, useMemo, useRef, useState } from "react";

import { Link } from "react-router";

import { drawRink } from "#/pages/proto-air-hockey/lib/draw-rink.ts";
import { createGame, stepGame, steerMallet } from "#/pages/proto-air-hockey/lib/physics.ts";
import { buildRink } from "#/pages/proto-air-hockey/lib/rink.ts";
import styles from "#/pages/proto-air-hockey/ui/ProtoAirHockeyPage/ProtoAirHockeyPage.module.css";
import {
  layoutPresets,
  type PlacedDevice,
  type TilePointerEvent,
} from "#/shared/lib/tiles/index.ts";
import { TileWall } from "#/shared/ui/TileWall/index.ts";

import type { GameState, Side } from "#/pages/proto-air-hockey/model/game.ts";

const featuredPresetIds = new Set(["l-shape", "column-tablet", "row"]);
const featuredPresets = layoutPresets.filter((preset) => featuredPresetIds.has(preset.id));
const [firstPreset] = featuredPresets;

const sideLabels: Record<Side, string> = { blue: "青", red: "赤" };

export const ProtoAirHockeyPage = () => {
  const [presetId, setPresetId] = useState(firstPreset.id);
  const [devices, setDevices] = useState<PlacedDevice[]>(() => firstPreset.devices);
  const [arranging, setArranging] = useState(false);
  const [cpu, setCpu] = useState<Record<Side, boolean>>({ blue: false, red: true });
  const rink = useMemo(() => buildRink(devices), [devices]);
  const stateRef = useRef<GameState | null>(null);

  useEffect(() => {
    stateRef.current = rink ? createGame(rink, performance.now(), stateRef.current) : null;
    let frameId = 0;
    const tick = (now: number) => {
      if (rink && stateRef.current) {
        stepGame(stateRef.current, rink, now);
      }
      frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frameId);
    };
  }, [rink]);

  useEffect(() => {
    if (stateRef.current) {
      stateRef.current.cpu = cpu;
    }
  }, [cpu]);

  const choosePreset = (id: string) => {
    setPresetId(id);
    setDevices(layoutPresets.find((preset) => preset.id === id)?.devices ?? []);
  };

  const handlePointer = (event: TilePointerEvent) => {
    const state = stateRef.current;
    const side = rink?.owners[event.deviceId];
    if (!state || !rink || !side || state.cpu[side] || event.type === "up") {
      return;
    }
    steerMallet({ rink, state }, side, { x: event.x, y: event.y });
  };

  const resetScore = () => {
    if (rink) {
      stateRef.current = createGame(rink, performance.now(), {
        cpu,
        score: { blue: 0, red: 0 },
      });
    }
  };

  return (
    <main className={styles.root}>
      <h1 className={styles.title}>エアホッケー</h1>
      <p className={styles.lead}>
        並べた画面全体がリンクになる。外形がそのまま壁で、両端の色のついた辺がゴール。青と赤の端末は、それぞれの側の人がなぞってマレットを動かす。
      </p>

      <div className={styles.controls}>
        {featuredPresets.map((preset) => (
          <button
            key={preset.id}
            type="button"
            aria-pressed={presetId === preset.id}
            onClick={() => {
              choosePreset(preset.id);
            }}
          >
            {preset.label}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={arranging}
          onClick={() => {
            setArranging(!arranging);
          }}
        >
          {arranging ? "並べ替えを終える" : "並べ替える"}
        </button>
        <button type="button" onClick={resetScore}>
          スコアをリセット
        </button>
      </div>

      <div className={styles.controls}>
        {(["blue", "red"] as const).map((side) => (
          <label key={side} className={styles.field}>
            <input
              type="checkbox"
              checked={cpu[side]}
              onChange={(event) => {
                setCpu({ ...cpu, [side]: event.target.checked });
              }}
            />
            {sideLabels[side]}を CPU にする
          </label>
        ))}
      </div>

      <p className={styles.hint}>
        {arranging
          ? "端末をドラッグで動かす。ダブルクリックで縦横を切り替える。並べ方に合わせて壁とゴールが引き直される"
          : "自分の色の端末をなぞるとマレットが指を追う。端末の境目では指が離れたことになる。2 人で遊ぶときは CPU を外す"}
      </p>

      <TileWall
        arranging={arranging}
        devices={devices}
        draw={(ctx, frame) => {
          const state = stateRef.current;
          drawRink(ctx, frame, rink && state ? { rink, state } : null);
        }}
        onDevicesChange={(next) => {
          setPresetId("");
          setDevices(next);
        }}
        onPointer={handlePointer}
      />

      <Link to="/proto">プロトタイプ一覧へ</Link>
    </main>
  );
};
