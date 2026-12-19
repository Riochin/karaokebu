import { data, useSearchParams, type ShouldRevalidateFunctionArgs } from "react-router";
import { roomIdSchema } from "websocket-contract";

import {
  createAdminClient,
  createPublishController,
  MEDIA_MODES,
  PuzzleAdminPage,
} from "#/pages/puzzle-admin/index.ts";
import { APP_NAME } from "#/shared/config/index.ts";
import { LoadingScreen } from "#/shared/ui/index.ts";

import type { Route } from "./+types/puzzle-admin";

export const meta = ({ params }: Route.MetaArgs) => [
  { title: `Host room ${params.roomId} | ${APP_NAME}` },
];

export const loader = ({ params, request }: Route.LoaderArgs) => {
  const roomId = roomIdSchema.safeParse(params.roomId);
  if (
    !roomId.success ||
    (params.mode !== undefined && !MEDIA_MODES.some((mode) => mode === params.mode)) ||
    (params.step !== undefined && params.step !== "gather")
  ) {
    throw data("Not found", { status: 404 });
  }
  return { joinUrl: `${new URL(request.url).origin}/puzzles/${roomId.data}`, roomId: roomId.data };
};

export const clientLoader = async ({ serverLoader }: Route.ClientLoaderArgs) => {
  const loaded = await serverLoader();
  return {
    ...loaded,
    client: createAdminClient(loaded.roomId),
    publisher: createPublishController(loaded.roomId),
  };
};

clientLoader.hydrate = true as const;

export const shouldRevalidate = ({ currentParams, nextParams }: ShouldRevalidateFunctionArgs) =>
  currentParams.roomId !== nextParams.roomId;

export const HydrateFallback = () => <LoadingScreen message="Getting the host screen ready…" />;

const PuzzleAdmin = ({ loaderData, params }: Route.ComponentProps) => {
  const [search] = useSearchParams();
  return (
    <PuzzleAdminPage
      {...loaderData}
      chosenMode={MEDIA_MODES.find((mode) => mode === params.mode) ?? null}
      gathering={params.step === "gather"}
      image={search.get("image")}
    />
  );
};

export default PuzzleAdmin;
