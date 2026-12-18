export type RoomGateway = {
  connect: (roomId: string, request: Request) => Promise<Response>;
};

type PuzzleGateway = {
  forward: (roomId: string, request: Request) => Promise<Response>;
};

type StreamRelayGateway = {
  publishUrl: (streamId: string) => Promise<string>;
  subscribeUrl: (streamId: string) => Promise<string | null>;
};

export type AppBindings = {
  PUZZLES: PuzzleGateway;
  ROOMS: RoomGateway;
  STREAM_PUBLISH_KEY: string | undefined;
  STREAM_RELAYS: StreamRelayGateway;
};
