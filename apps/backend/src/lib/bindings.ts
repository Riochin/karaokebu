export type RoomGateway = {
  connect: (roomId: string, request: Request) => Promise<Response>;
};

type PuzzleGateway = {
  forward: (roomId: string, request: Request) => Promise<Response>;
};

export type AppBindings = {
  PUZZLES: PuzzleGateway;
  ROOMS: RoomGateway;
};
