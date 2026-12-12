import { data } from "react-router";
import { roomIdSchema } from "room-protocol";

import { RoomPage } from "#/pages/room/index.ts";

import type { Route } from "./+types/room";

export const meta = ({ params }: Route.MetaArgs) => [
  { title: `ボールを転がす部屋 ${params.roomId} | karaokebu` },
];

export const loader = ({ params, request }: Route.LoaderArgs) => {
  const roomId = roomIdSchema.safeParse(params.roomId);
  if (!roomId.success) {
    throw data("Room not found", { status: 404 });
  }
  const { origin } = new URL(request.url);
  return { roomId: roomId.data, roomUrl: `${origin}/rooms/${roomId.data}` };
};

const Room = ({ loaderData }: Route.ComponentProps) => (
  <RoomPage roomId={loaderData.roomId} roomUrl={loaderData.roomUrl} />
);

export default Room;
