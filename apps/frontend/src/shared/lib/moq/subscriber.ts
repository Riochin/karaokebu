import * as Moq from "@moq/net";
import { broadcastPath } from "websocket-contract";

import { createCleanup } from "#/shared/lib/cleanup.ts";
import {
  decodeAudioChunk,
  decodeStreamFrame,
  RELAY_VERSIONS,
  relayTokens,
  type AudioChunk,
  type StreamFrame,
} from "#/shared/lib/moq/stream-frame.ts";

type StreamSubscriberOptions = {
  url: URL;
  relayCat: string | null;
  streamId: string;
  track: string;
  onFrame: (frame: StreamFrame) => void;
  onAudio: (chunk: AudioChunk) => void;
  onClosed: (error: unknown) => void;
};

export type StreamSubscriber = { close: () => void };

export const openStreamSubscriber = async ({
  url,
  relayCat,
  streamId,
  track: trackName,
  onFrame,
  onAudio,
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
      tokens: relayTokens(relayCat),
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
      const audio = decodeAudioChunk(frame.payload);
      const video = audio ? undefined : decodeStreamFrame(frame.payload);
      if (audio) {
        onAudio(audio);
      } else if (video) {
        onFrame(video);
      }
      await readFrames(group);
    };
    const current: { track?: Moq.Track.Subscriber; groups: Moq.Group.Consumer[] } = { groups: [] };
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
          const newest = current.groups.at(-1);
          if (newest && group.start < newest.start) {
            group.close();
          } else {
            current.groups.at(-2)?.close();
            current.groups = [...current.groups.slice(-1), group];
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
      for (const group of current.groups) {
        group.close();
      }
      current.groups = [];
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
