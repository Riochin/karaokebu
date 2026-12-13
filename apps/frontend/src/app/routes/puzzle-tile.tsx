import { data } from "react-router";
import { roomIdSchema } from "room-protocol";

import { createTileClient, PuzzleTilePage } from "#/pages/puzzle/index.ts";

import type { Route } from "./+types/puzzle-tile";

export const meta = ({ params }: Route.MetaArgs) => [
  { title: `敷き詰めパズル ${params.roomId} | karaokebu` },
  { content: "width=device-width, initial-scale=1, viewport-fit=cover", name: "viewport" },
  { content: "yes", name: "mobile-web-app-capable" },
  { content: "yes", name: "apple-mobile-web-app-capable" },
  { content: "black-translucent", name: "apple-mobile-web-app-status-bar-style" },
  { content: `パズル ${params.roomId}`, name: "apple-mobile-web-app-title" },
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
