import { data } from "react-router";
import { roomIdSchema } from "room-protocol";

import { createRoomClient, RoomPage } from "#/pages/room/index.ts";
import { APP_NAME } from "#/shared/config/index.ts";

import type { Route } from "./+types/room";

export const meta = ({ params }: Route.MetaArgs) => [
  { title: `Ball room ${params.roomId} | ${APP_NAME}` },
];

export const loader = ({ params, request }: Route.LoaderArgs) => {
  const roomId = roomIdSchema.safeParse(params.roomId);
  if (!roomId.success) {
    throw data("Room not found", { status: 404 });
  }
  return {
    roomId: roomId.data,
    roomUrl: `${new URL(request.url).origin}/dev/rooms/${roomId.data}`,
  };
};

export const clientLoader = async ({ serverLoader }: Route.ClientLoaderArgs) => {
  const loaded = await serverLoader();
  return { ...loaded, client: createRoomClient(loaded.roomId) };
};

clientLoader.hydrate = true as const;

export const HydrateFallback = () => <p>Preparing the room…</p>;

const Room = ({ loaderData }: Route.ComponentProps) => <RoomPage {...loaderData} />;

export default Room;
