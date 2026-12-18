import { data } from "react-router";
import { roomIdSchema } from "room-protocol";

import { createTileClient, PuzzleTilePage } from "#/pages/puzzle/index.ts";
import { APP_NAME } from "#/shared/config/index.ts";

import type { Route } from "./+types/puzzle-tile";

export const meta = ({ params }: Route.MetaArgs) => [
  { title: `部屋 ${params.roomId} | ${APP_NAME}` },
  { content: "width=device-width, initial-scale=1, viewport-fit=cover", name: "viewport" },
  { content: "yes", name: "mobile-web-app-capable" },
  { content: "yes", name: "apple-mobile-web-app-capable" },
  { content: "black-translucent", name: "apple-mobile-web-app-status-bar-style" },
  { content: APP_NAME, name: "apple-mobile-web-app-title" },
];

export const loader = ({ params }: Route.LoaderArgs) => {
  const roomId = roomIdSchema.safeParse(params.roomId);
  if (!roomId.success) {
    throw data("Room not found", { status: 404 });
  }
  return { roomId: roomId.data };
};

export const clientLoader = async ({ serverLoader }: Route.ClientLoaderArgs) => {
  const loaded = await serverLoader();
  return { ...loaded, client: createTileClient(loaded.roomId) };
};

clientLoader.hydrate = true as const;

export const HydrateFallback = () => <p>部屋に入る準備をしています…</p>;

const PuzzleTile = ({ loaderData }: Route.ComponentProps) => <PuzzleTilePage {...loaderData} />;

export default PuzzleTile;
