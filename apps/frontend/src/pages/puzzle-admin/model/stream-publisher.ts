import * as Moq from "@moq/net";

import { broadcastPath, encodeStreamFrame, RELAY_VERSIONS } from "#/shared/lib/moq/index.ts";

import type { EncodedFrame } from "#/pages/puzzle-admin/model/tile-encoders.ts";

type TrackFrame = { payload: Uint8Array; timestamp: Moq.Time.Timestamp };

type GroupSink = { writeFrame: (frame: TrackFrame) => void; finish: () => unknown };

type TrackSink = { appendGroup: (frame: TrackFrame) => GroupSink };

type WriteInput = { payload: Uint8Array; capturedAt: number; key: boolean };

type StreamPublisherOptions = {
  url: URL;
  streamId: string;
  onClosed: (error: unknown) => void;
};

type OpenTrack = { writer: ReturnType<typeof createGroupWriter>; close: () => void };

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

export const openStreamPublisher = async ({ url, streamId, onClosed }: StreamPublisherOptions) => {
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
    const tracks = new Map<string, OpenTrack>();
    const closeTrack = (name: string) => {
      const open = tracks.get(name);
      tracks.delete(name);
      open?.close();
    };
    closers.push(() => {
      closeAll(
        [...tracks.keys()].map((name) => () => {
          closeTrack(name);
        }),
      );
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
      publish: (track: string, frame: EncodedFrame) => {
        tracks.get(track)?.writer.write({
          capturedAt: frame.capturedAt,
          key: frame.key,
          payload: encodeStreamFrame(frame),
        });
      },
      setTracks: (names: readonly string[]) => {
        for (const name of tracks.keys()) {
          if (!names.includes(name)) {
            closeTrack(name);
          }
        }
        for (const name of names.filter((n) => !tracks.has(n))) {
          const track = route.broadcast.createTrack(name, { timescale: Moq.Time.Timescale.MILLI });
          if (!track) {
            throw new Error(`Could not set up the video track ${name}`);
          }
          const writer = createGroupWriter(track);
          tracks.set(name, {
            close: () => {
              writer.finish();
              track.close();
              route.broadcast.removeTrack(name);
            },
            writer,
          });
        }
      },
    };
  } catch (error) {
    close();
    throw error;
  }
};
