import { describe, expect, it } from "vitest";

import { physicalInsets } from "#/pages/puzzle-tile/model/render.ts";

describe("physicalInsets", () => {
  const insets = { bottom: 2, left: 4, right: 3, top: 1 };

  it("keeps edges as they are in portrait", () => {
    expect(physicalInsets(insets, 0)).toEqual(insets);
  });

  it("maps the on-screen top to the physical right when turned 90 degrees", () => {
    expect(physicalInsets(insets, 90)).toEqual({ bottom: 3, left: 2, right: 1, top: 4 });
  });
});
