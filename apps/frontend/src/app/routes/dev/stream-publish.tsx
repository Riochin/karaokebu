import { data } from "react-router";
import { roomIdSchema } from "websocket-contract";

import { createPublishController } from "#/features/publish-stream/index.ts";
import { StreamPublishPage } from "#/pages/stream-publish/index.ts";
import { APP_NAME } from "#/shared/config/index.ts";

import type { Route } from "./+types/stream-publish";

export const meta = ({ params }: Route.MetaArgs) => [
  { title: `Video stream for room ${params.streamId} | ${APP_NAME}` },
];

export const loader = ({ params }: Route.LoaderArgs) => {
  const roomId = roomIdSchema.safeParse(params.streamId);
  if (!roomId.success) {
    throw data("Room not found", { status: 404 });
  }
  return { roomId: roomId.data };
};

export const clientLoader = async ({ serverLoader }: Route.ClientLoaderArgs) => {
  const loaded = await serverLoader();
  return { ...loaded, controller: createPublishController(loaded.roomId) };
};

clientLoader.hydrate = true as const;

export const HydrateFallback = () => <p>Preparing the stream page…</p>;

const StreamPublish = ({ loaderData }: Route.ComponentProps) => (
  <StreamPublishPage {...loaderData} />
);

export default StreamPublish;
