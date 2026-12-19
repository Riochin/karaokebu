type PuzzleRoomStub = {
  fetch: (request: Request) => Promise<Response>;
};

export type AppBindings = {
  PUZZLE_ROOM: {
    getByName: (roomId: string) => PuzzleRoomStub;
  };
};
