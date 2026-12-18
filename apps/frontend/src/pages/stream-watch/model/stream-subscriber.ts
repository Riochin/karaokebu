import * as Moq from "@moq/net";

import {
  broadcastPath,
  decodeStreamFrame,
  RELAY_VERSIONS,
  type StreamFrame,
} from "#/shared/lib/moq/index.ts";

const LIVE_SUBSCRIPTION: Moq.Track.Subscription = {
  ranges: [{ start: { live: { max: Moq.Clock.Duration.secs(1), min: Moq.Clock.Duration.ZERO } } }],
};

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

    const following = origin.consume().follow(Moq.Path.from(broadcastPath(streamId)));
    closers.push(() => {
      following.close();
    });
    following.closed.then(fail, fail);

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
    const current: { track?: Moq.Track.Subscriber } = {};
    const readGroups = (track: Moq.Track.Subscriber) => {
      track
        .recvGroup()
        .then(async (group) => {
          if (group) {
            await readFrames(group).catch((error: unknown) => {
              console.warn(`Skipped the rest of group ${group.start}`, error);
              group.close();
            });
            readGroups(track);
          }
        })
        .catch((error: unknown) => {
          if (current.track === track) {
            fail(error);
          }
        });
    };
    closers.push(() => {
      current.track?.close();
    });
    const stopWatching = following.active.watch((broadcast) => {
      current.track?.close();
      current.track = broadcast?.track(trackName).subscribe(LIVE_SUBSCRIPTION);
      if (current.track) {
        readGroups(current.track);
      }
    });
    closers.push(stopWatching);

    return { close };
  } catch (error) {
    close();
    throw error;
  }
};
