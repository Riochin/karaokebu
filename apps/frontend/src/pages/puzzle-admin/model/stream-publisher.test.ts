import { describe, expect, it } from "vitest";

import { createGroupWriter } from "#/pages/puzzle-admin/model/stream-publisher.ts";

const fakeTrack = () => {
  const log: string[] = [];
  let groups = 0;
  return {
    appendGroup: () => {
      groups++;
      const id = groups;
      log.push(`open ${id}`);
      return {
        finish: () => {
          log.push(`finish ${id}`);
        },
        writeFrame: ({ timestamp }: { timestamp: { value: number } }) => {
          log.push(`frame ${id} at ${timestamp.value}`);
        },
      };
    },
    log,
  };
};

const frame = (capturedAt: number, key: boolean) => ({
  capturedAt,
  key,
  payload: new Uint8Array([1]),
});

describe("createGroupWriter", () => {
  it("starts a new group on each keyframe and appends delta frames to it", () => {
    const track = fakeTrack();
    const writer = createGroupWriter(track);
    writer.write(frame(0, true));
    writer.write(frame(33, false));
    writer.write(frame(1000, true));
    writer.write(frame(1033, false));
    writer.finish();
    expect(track.log).toEqual([
      "open 1",
      "frame 1 at 33",
      "finish 1",
      "open 2",
      "frame 2 at 1033",
      "finish 2",
    ]);
  });

  it("drops delta frames that arrive before the first keyframe", () => {
    const track = fakeTrack();
    const writer = createGroupWriter(track);
    writer.write(frame(0, false));
    writer.write(frame(33, true));
    expect(track.log).toEqual(["open 1"]);
  });

  it("never moves a frame's timestamp back within a group, so a late audio chunk is not refused", () => {
    const track = fakeTrack();
    const writer = createGroupWriter(track);
    writer.write(frame(1000, true));
    writer.write(frame(1040, false));
    writer.write(frame(1020, false));
    writer.write(frame(1060, false));
    expect(track.log).toEqual(["open 1", "frame 1 at 1040", "frame 1 at 1040", "frame 1 at 1060"]);
  });
});
