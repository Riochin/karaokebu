import { describe, expect, it } from "vitest";

import {
  arrangementProblems,
  dragTile,
  dropTile,
  grabTile,
  rotateSelected,
  startArrangement,
} from "#/pages/puzzle-admin/model/arrange.ts";

import type { RoomTile } from "websocket-contract";

const spec = { bodyHeightMm: 150, bodyWidthMm: 70, viewHeightMm: 140, viewWidthMm: 60 };
const tile = (id: string): RoomTile => ({
  connected: true,
  id,
  label: "Phone",
  ready: true,
  resolution: { height: 2400, width: 1100 },
  sizeSource: "catalog",
  spec,
});
const tiles = [tile("a"), tile("b")];
const placements = [
  { id: "a", rotation: 0, x: 35, y: 75 },
  { id: "b", rotation: 0, x: 105, y: 75 },
] as const;
const source = { height: 1080, width: 1920 };

describe("arranging the phones", () => {
  it("frames the layout the way the video covers it", () => {
    const { frame } = startArrangement(source, placements, tiles);
    expect(frame.width / frame.height).toBeCloseTo(1920 / 1080);
    expect(frame.height).toBeCloseTo(140);
  });

  it("moves the grabbed phone by the pointer, scaled to millimetres", () => {
    const grabbed = grabTile(startArrangement(source, placements, tiles), "b", { x: 0, y: 0 });
    const moved = dragTile(grabbed, tiles, { mmPerPx: 0.5, to: { x: 100, y: 40 } });
    expect(moved.placements[1]).toMatchObject({ x: 155, y: 95 });
    expect(arrangementProblems(moved, tiles)).toEqual(new Set(["b"]));
    expect(dropTile(moved).drag).toBeNull();
    expect(dropTile(moved).selected).toBe("b");
  });

  it("snaps the phone back against its neighbour and flags overlaps", () => {
    const grabbed = grabTile(startArrangement(source, placements, tiles), "b", { x: 0, y: 0 });
    expect(
      dragTile(grabbed, tiles, { mmPerPx: 1, to: { x: 5, y: 0 } }).placements[1].x,
    ).toBeCloseTo(105);
    const overlapping = dragTile(grabbed, tiles, { mmPerPx: 1, to: { x: -30, y: 0 } });
    expect(arrangementProblems(overlapping, tiles)).toEqual(new Set(["a", "b"]));
  });

  it("turns the selected phone by a quarter", () => {
    const selected = grabTile(startArrangement(source, placements, tiles), "a", { x: 0, y: 0 });
    expect(rotateSelected(selected, tiles).placements[0].rotation).toBe(90);
    expect(rotateSelected(startArrangement(source, placements, tiles), tiles).placements).toEqual(
      placements,
    );
  });
});
