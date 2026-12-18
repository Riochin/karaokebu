import { data } from "react-router";
import { roomIdSchema } from "room-protocol";

import { createAdminClient, PuzzleAdminPage } from "#/pages/puzzle/index.ts";
import { APP_NAME } from "#/shared/config/index.ts";

import type { Route } from "./+types/puzzle-admin";

export const meta = ({ params }: Route.MetaArgs) => [
  { title: `部屋 ${params.roomId} をひらく | ${APP_NAME}` },
];

export const loader = ({ params, request }: Route.LoaderArgs) => {
  const roomId = roomIdSchema.safeParse(params.roomId);
  if (!roomId.success) {
    throw data("Room not found", { status: 404 });
  }
  return { joinUrl: `${new URL(request.url).origin}/puzzles/${roomId.data}`, roomId: roomId.data };
};

export const clientLoader = async ({ serverLoader }: Route.ClientLoaderArgs) => {
  const loaded = await serverLoader();
  return { ...loaded, client: createAdminClient(loaded.roomId) };
};

clientLoader.hydrate = true as const;

export const HydrateFallback = () => <p>管理画面を準備しています…</p>;

const PuzzleAdmin = ({ loaderData }: Route.ComponentProps) => <PuzzleAdminPage {...loaderData} />;

export default PuzzleAdmin;
