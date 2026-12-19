import { describe, expect, it } from "vitest";

import { createGroupWriter } from "#/features/publish-stream/model/stream-publisher/stream-publisher.ts";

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
        writeFrame: () => {
          log.push(`frame ${id}`);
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
    expect(track.log).toEqual(["open 1", "frame 1", "finish 1", "open 2", "frame 2", "finish 2"]);
  });

  it("drops delta frames that arrive before the first keyframe", () => {
    const track = fakeTrack();
    const writer = createGroupWriter(track);
    writer.write(frame(0, false));
    writer.write(frame(33, true));
    expect(track.log).toEqual(["open 1"]);
  });
});
