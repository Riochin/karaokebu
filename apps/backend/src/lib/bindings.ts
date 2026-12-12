export type RoomGateway = {
  connect: (roomId: string, request: Request) => Promise<Response>;
};

export type AppBindings = {
  ROOMS: RoomGateway;
};
