import * as Moq from "@moq/net";

import {
  broadcastPath,
  decodeStreamFrame,
  RELAY_VERSIONS,
  type StreamFrame,
} from "#/shared/lib/moq/index.ts";

type StreamSubscriberOptions = {
  url: URL;
  streamId: string;
  track: string;
  onFrame: (frame: StreamFrame) => void;
  onClosed: (error: unknown) => void;
};

export type StreamSubscriber = { close: () => void };

export const openStreamSubscriber = async ({
  url,
  streamId,
  track: trackName,
  onFrame,
  onClosed,
}: StreamSubscriberOptions): Promise<StreamSubscriber> => {
  const closers: (() => void)[] = [];
  const close = () => {
    for (const closer of closers.splice(0).toReversed()) {
      try {
        closer();
      } catch (error) {
        console.warn("Failed to close the relay subscription", error);
      }
    }
  };
  const fail = (error: unknown) => {
    if (closers.length > 0) {
      close();
      onClosed(error);
    }
  };
  try {
    const origin = new Moq.Origin.Producer();
    closers.push(() => {
      origin.close();
    });
    const connection = await Moq.Connection.connect({
      consume: origin,
      url,
      versions: RELAY_VERSIONS,
    });
    closers.push(() => {
      connection.close().catch(() => {});
    });
    connection.closed.then(fail, fail);

    const request = origin.consume().request(Moq.Path.from(broadcastPath(streamId)));
    closers.push(() => {
      request.close();
    });
    const broadcast = await request.broadcast();
    const track = broadcast.track(trackName).subscribe();
    closers.push(() => {
      track.close();
    });

    const readFrames = async (group: Moq.Group.Consumer): Promise<void> => {
      const frame = await group.readFrame();
      if (!frame) {
        group.close();
        return;
      }
      const decoded = decodeStreamFrame(frame.payload);
      if (decoded) {
        onFrame(decoded);
      }
      await readFrames(group);
    };
    const readGroups = () => {
      track
        .recvGroup()
        .then(async (group) => {
          if (!group) {
            fail(null);
            return;
          }
          await readFrames(group);
          readGroups();
        })
        .catch(fail);
    };
    readGroups();

    return { close };
  } catch (error) {
    close();
    throw error;
  }
};
