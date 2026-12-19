import { describe, expect, it } from "vitest";

import { roomIdFromJoinText } from "#/pages/puzzle/model/join.ts";

describe("roomIdFromJoinText", () => {
  it("reads the room from a join URL", () => {
    expect(roomIdFromJoinText("https://example.com/puzzles/abcd")).toBe("abcd");
  });

  it("accepts a typed code with spaces and capital letters", () => {
    expect(roomIdFromJoinText(" AB cd ")).toBe("abcd");
  });

  it("rejects other URLs and malformed codes", () => {
    expect(roomIdFromJoinText("https://example.com/puzzles/abcd/admin")).toBeNull();
    expect(roomIdFromJoinText("https://example.com/songs")).toBeNull();
    expect(roomIdFromJoinText("ab")).toBeNull();
    expect(roomIdFromJoinText("ab1d")).toBeNull();
    expect(roomIdFromJoinText("abcde")).toBeNull();
    expect(roomIdFromJoinText("ab/cd")).toBeNull();
  });
});
