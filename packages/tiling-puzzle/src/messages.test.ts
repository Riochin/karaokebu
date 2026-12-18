import { describe, expect, it } from "vitest";

import { parsePuzzleClientMessage } from "#/messages.ts";

describe("parsePuzzleClientMessage", () => {
  it("accepts hello from every role", () => {
    const secret = "0123456789abcdef0123";
    expect(
      parsePuzzleClientMessage(JSON.stringify({ role: "admin", secret, type: "hello" })),
    ).toMatchObject({ role: "admin" });
    expect(
      parsePuzzleClientMessage(JSON.stringify({ role: "publisher", secret, type: "hello" })),
    ).toMatchObject({ role: "publisher" });
    const tile = {
      device: {
        label: "iPhone",
        resolution: { height: 2556, width: 1179 },
        sizeSource: "catalog",
        spec: { bodyHeightMm: 147, bodyWidthMm: 71, viewHeightMm: 120, viewWidthMm: 65 },
      },
      id: "00000000-0000-4000-8000-000000000001",
      role: "tile",
      secret,
      type: "hello",
    };
    expect(parsePuzzleClientMessage(JSON.stringify(tile))).toMatchObject({ role: "tile" });
  });

  it("rejects a tile hello without a device", () => {
    const hello = {
      id: "00000000-0000-4000-8000-000000000001",
      role: "tile",
      secret: "0123456789abcdef0123",
      type: "hello",
    };
    expect(parsePuzzleClientMessage(JSON.stringify(hello))).toBeUndefined();
  });

  it("accepts starting with an uploaded video", () => {
    const start = { image: { kind: "video", version: 2 }, type: "start" };
    expect(parsePuzzleClientMessage(JSON.stringify(start))).toEqual(start);
  });

  it("accepts starting with a live stream on an https relay only", () => {
    const live = { kind: "live", relayToken: "", relayUrl: "https://relay.example.com" };
    expect(parsePuzzleClientMessage(JSON.stringify({ image: live, type: "start" }))).toBeDefined();
    const insecure = { ...live, relayUrl: "http://relay.example.com" };
    expect(
      parsePuzzleClientMessage(JSON.stringify({ image: insecure, type: "start" })),
    ).toBeUndefined();
  });
});
