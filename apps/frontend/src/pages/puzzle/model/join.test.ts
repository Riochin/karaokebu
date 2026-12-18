import { describe, expect, it } from "vitest";

import { roomIdFromJoinText } from "#/pages/puzzle/model/join.ts";

describe("roomIdFromJoinText", () => {
  it("reads the room from a join URL", () => {
    expect(roomIdFromJoinText("https://example.com/puzzles/ab12cd34")).toBe("ab12cd34");
  });

  it("accepts a typed code with spaces and capital letters", () => {
    expect(roomIdFromJoinText(" AB12 cd34 ")).toBe("ab12cd34");
  });

  it("rejects other URLs and malformed codes", () => {
    expect(roomIdFromJoinText("https://example.com/puzzles/ab12cd34/admin")).toBeNull();
    expect(roomIdFromJoinText("https://example.com/songs")).toBeNull();
    expect(roomIdFromJoinText("ab")).toBeNull();
    expect(roomIdFromJoinText("ab12/cd34")).toBeNull();
  });
});
