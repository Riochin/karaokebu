type PuzzleGateway = {
  forward: (roomId: string, request: Request) => Promise<Response>;
};

export type AppBindings = {
  PUZZLES: PuzzleGateway;
};
