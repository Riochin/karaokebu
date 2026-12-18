import * as Moq from "@moq/net";

import {
  broadcastPath,
  encodeStreamFrame,
  RELAY_VERSIONS,
  VIDEO_TRACK,
} from "#/shared/lib/moq/index.ts";

import type { StreamPublisher } from "#/pages/stream-publish/model/contracts.ts";

type TrackFrame = { payload: Uint8Array; timestamp: Moq.Time.Timestamp };

type GroupSink = { writeFrame: (frame: TrackFrame) => void; finish: () => unknown };

type TrackSink = { appendGroup: (frame: TrackFrame) => GroupSink };

type WriteInput = { payload: Uint8Array; key: boolean };

type StreamPublisherOptions = {
  url: URL;
  streamId: string;
  onClosed: (error: unknown) => void;
};

export const createGroupWriter = (track: TrackSink) => {
  let group: GroupSink | null = null;
  let groupKey = -1;
  return {
    finish: () => {
      group?.finish();
      group = null;
    },
    write: ({ payload, key }: WriteInput) => {
      if (key) {
        group?.finish();
        groupKey++;
        group = track.appendGroup({ payload, timestamp: Moq.Time.Timestamp.unscaled(groupKey) });
      } else {
        group?.writeFrame({ payload, timestamp: Moq.Time.Timestamp.unscaled(groupKey) });
      }
    },
  };
};

const closeAll = (closers: (() => void)[]) => {
  for (const closer of closers.toReversed()) {
    try {
      closer();
    } catch (error) {
      console.warn("Failed to close the relay track", error);
    }
  }
};

export const openStreamPublisher = async ({
  url,
  streamId,
  onClosed,
}: StreamPublisherOptions): Promise<StreamPublisher> => {
  const closers: (() => void)[] = [];
  const close = () => {
    closeAll(closers.splice(0));
  };
  try {
    const origin = new Moq.Origin.Producer();
    closers.push(() => {
      origin.close();
    });
    const connection = await Moq.Connection.connect({
      publish: origin.consume(),
      url,
      versions: RELAY_VERSIONS,
    });
    closers.push(() => {
      connection.close().catch(() => {});
    });
    const route = origin.route(Moq.Path.from(broadcastPath(streamId)));
    closers.push(() => {
      route.close();
    });
    const track = route.broadcast.createTrack(VIDEO_TRACK);
    if (!track) {
      throw new Error("映像の track を用意できませんでした");
    }
    const writer = createGroupWriter(track);
    closers.push(() => {
      writer.finish();
      track.close();
    });
    connection.closed.then(
      (error) => {
        if (closers.length > 0) {
          onClosed(error);
        }
      },
      () => {},
    );
    return {
      close,
      publish: (frame) => {
        writer.write({
          key: frame.key,
          payload: encodeStreamFrame(frame),
        });
      },
    };
  } catch (error) {
    close();
    throw error;
  }
};
