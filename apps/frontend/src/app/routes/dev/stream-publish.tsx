import { data } from "react-router";
import { streamIdSchema } from "room-protocol";

import { createPublishController, StreamPublishPage } from "#/pages/stream-publish/index.ts";
import { APP_NAME } from "#/shared/config/index.ts";

import type { Route } from "./+types/stream-publish";

export const meta = ({ params }: Route.MetaArgs) => [
  { title: `Video stream ${params.streamId} | ${APP_NAME}` },
];

export const loader = ({ params }: Route.LoaderArgs) => {
  const streamId = streamIdSchema.safeParse(params.streamId);
  if (!streamId.success) {
    throw data("Stream not found", { status: 404 });
  }
  return { streamId: streamId.data };
};

export const clientLoader = async ({ serverLoader }: Route.ClientLoaderArgs) => {
  const loaded = await serverLoader();
  return { ...loaded, controller: createPublishController(loaded.streamId) };
};

clientLoader.hydrate = true as const;

export const HydrateFallback = () => <p>Preparing the stream page…</p>;

const StreamPublish = ({ loaderData }: Route.ComponentProps) => (
  <StreamPublishPage {...loaderData} />
);

export default StreamPublish;
