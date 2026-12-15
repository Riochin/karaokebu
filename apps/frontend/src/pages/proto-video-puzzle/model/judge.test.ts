import { describe, expect, it } from "vitest";

import {
  judgeStroke,
  nearestEdge,
  toHardwareLocal,
  type StrokeSegment,
} from "#/pages/proto-video-puzzle/model/judge.ts";
import { PUZZLE_PRESETS } from "#/pages/proto-video-puzzle/model/puzzle.ts";
import { screenRect } from "#/shared/lib/tiles/index.ts";

const makeSegment = (
  deviceId: string,
  options: {
    endedAt: number;
    enterEdge: StrokeSegment["enterEdge"];
    enterOffsetMm: number;
    exitEdge: StrokeSegment["exitEdge"];
    exitOffsetMm: number;
    startedAt: number;
  },
): StrokeSegment => ({
  deviceId,
  points: [],
  ...options,
});

describe("one-stroke server judge", () => {
  const grid2x2 = PUZZLE_PRESETS[0]?.devices ?? [];

  it("passes when a single stroke visits all 4 phones across valid matching borders", () => {
    const segments: StrokeSegment[] = [
      makeSegment("p1", {
        endedAt: 200,
        enterEdge: "left",
        enterOffsetMm: 30,
        exitEdge: "right",
        exitOffsetMm: 32,
        startedAt: 0,
      }),
      makeSegment("p2", {
        endedAt: 500,
        enterEdge: "left",
        enterOffsetMm: 38,
        exitEdge: "bottom",
        exitOffsetMm: 70,
        startedAt: 280,
      }),
      makeSegment("p4", {
        endedAt: 800,
        enterEdge: "top",
        enterOffsetMm: 78,
        exitEdge: "left",
        exitOffsetMm: 35,
        startedAt: 560,
      }),
      makeSegment("p3", {
        endedAt: 1100,
        enterEdge: "right",
        enterOffsetMm: 28,
        exitEdge: "left",
        exitOffsetMm: 30,
        startedAt: 870,
      }),
    ];
    const result = judgeStroke(grid2x2, segments);
    expect(result.passed).toBe(true);
    expect(result.missingDeviceIds).toEqual([]);
    expect(result.crossings).toHaveLength(3);
    expect(result.crossings.every((crossing) => crossing.ok)).toBe(true);
  });

  it("fails with not-adjacent when crossing diagonally between non-adjacent devices", () => {
    const segments: StrokeSegment[] = [
      makeSegment("p1", {
        endedAt: 200,
        enterEdge: "left",
        enterOffsetMm: 30,
        exitEdge: "right",
        exitOffsetMm: 30,
        startedAt: 0,
      }),
      makeSegment("p4", {
        endedAt: 500,
        enterEdge: "left",
        enterOffsetMm: 30,
        exitEdge: "bottom",
        exitOffsetMm: 60,
        startedAt: 260,
      }),
    ];
    const result = judgeStroke(grid2x2, segments);
    expect(result.passed).toBe(false);
    expect(result.crossings[0]?.reason).toBe("not-adjacent");
  });

  it("fails with wrong-edge when a phone is rotated relative to the target", () => {
    const segments: StrokeSegment[] = [
      makeSegment("p1", {
        endedAt: 200,
        enterEdge: "left",
        enterOffsetMm: 30,
        exitEdge: "right",
        exitOffsetMm: 30,
        startedAt: 0,
      }),
      makeSegment("p2", {
        endedAt: 500,
        enterEdge: "top",
        enterOffsetMm: 30,
        exitEdge: "bottom",
        exitOffsetMm: 30,
        startedAt: 260,
      }),
    ];
    const result = judgeStroke(grid2x2, segments);
    expect(result.passed).toBe(false);
    expect(result.crossings[0]?.reason).toBe("wrong-edge");
  });

  it("maps rotated pointer coordinates back to hardware-local space", () => {
    const target = grid2x2.at(0);
    expect(target).toBeDefined();
    if (!target) {
      return;
    }
    const targetScreen = screenRect(target);
    const rotatedScreen = screenRect({ ...target, rotated: !target.rotated });
    const hardwarePoint = toHardwareLocal(
      { x: rotatedScreen.x + rotatedScreen.width, y: rotatedScreen.y + rotatedScreen.height / 2 },
      { currentScreen: rotatedScreen, rotatedRelative: true, targetScreen },
    );
    const edge = nearestEdge(hardwarePoint, {
      height: targetScreen.height,
      width: targetScreen.width,
    });
    expect(edge.edge).toBe("top");
  });
});
