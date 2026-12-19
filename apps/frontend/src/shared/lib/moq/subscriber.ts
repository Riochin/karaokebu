import * as Moq from "@moq/net";

import { createCleanup } from "#/shared/lib/cleanup.ts";
import {
  broadcastPath,
  decodeStreamFrame,
  RELAY_VERSIONS,
  type StreamFrame,
} from "#/shared/lib/moq/stream-frame.ts";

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
  const cleanup = createCleanup("the relay subscription");
  const fail = (error: unknown) => {
    if (cleanup.isPending()) {
      cleanup.run();
      onClosed(error);
    }
  };
  try {
    const origin = new Moq.Origin.Producer();
    cleanup.add(() => {
      origin.close();
    });
    const connection = await Moq.Connection.connect({
      consume: origin,
      url,
      versions: RELAY_VERSIONS,
    });
    cleanup.add(() => {
      connection.close().catch(() => {});
    });
    connection.closed.then(fail, fail);

    const following = origin.consume().follow(Moq.Path.from(broadcastPath(streamId)));
    cleanup.add(() => {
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
    const current: { track?: Moq.Track.Subscriber; group?: Moq.Group.Consumer } = {};
    const readGroups = (track: Moq.Track.Subscriber) => {
      track
        .recvGroup()
        .then((group) => {
          if (current.track !== track) {
            group?.close();
            return;
          }
          if (!group) {
            fail(new Error(`The track ${trackName} ended`));
            return;
          }
          if (current.group && group.start < current.group.start) {
            group.close();
          } else {
            current.group?.close();
            current.group = group;
            readFrames(group).catch(() => {
              group.close();
            });
          }
          readGroups(track);
        })
        .catch((error: unknown) => {
          if (current.track === track) {
            fail(error);
          }
        });
    };
    cleanup.add(() => {
      current.track?.close();
    });
    const stopWatching = following.active.watch((broadcast) => {
      current.track?.close();
      current.group?.close();
      current.group = undefined;
      current.track = broadcast?.track(trackName).subscribe();
      if (current.track) {
        readGroups(current.track);
      }
    });
    cleanup.add(stopWatching);

    return { close: cleanup.run };
  } catch (error) {
    cleanup.run();
    throw error;
  }
};
