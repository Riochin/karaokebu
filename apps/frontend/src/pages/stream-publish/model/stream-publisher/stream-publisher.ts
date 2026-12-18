import * as Moq from "@moq/net";

import {
  broadcastPath,
  encodeStreamFrame,
  RELAY_VERSIONS,
  VIDEO_TRACK,
} from "#/shared/lib/moq/index.ts";

import type { StreamPublisher } from "#/pages/stream-publish/model/contracts.ts";

const SUPERSEDED_GROUP_MAX_AGE = Moq.Clock.Duration.secs(2);

type TrackFrame = { payload: Uint8Array; timestamp: Moq.Time.Timestamp };

type GroupSink = { writeFrame: (frame: TrackFrame) => void; finish: () => unknown };

type TrackSink = { appendGroup: (frame: TrackFrame) => GroupSink };

type WriteInput = { payload: Uint8Array; capturedAt: number; key: boolean };

type StreamPublisherOptions = {
  url: URL;
  streamId: string;
  onClosed: (error: unknown) => void;
};

export const createGroupWriter = (track: TrackSink) => {
  let group: GroupSink | null = null;
  return {
    finish: () => {
      group?.finish();
      group = null;
    },
    write: ({ payload, capturedAt, key }: WriteInput) => {
      const timestamp = Moq.Time.Timestamp.fromMillis(capturedAt);
      if (key) {
        group?.finish();
        group = track.appendGroup({ payload, timestamp });
      } else {
        group?.writeFrame({ payload, timestamp });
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
    const track = route.broadcast.createTrack(VIDEO_TRACK, {
      maxAge: SUPERSEDED_GROUP_MAX_AGE,
      timescale: Moq.Time.Timescale.MILLI,
    });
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
          capturedAt: frame.capturedAt,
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
