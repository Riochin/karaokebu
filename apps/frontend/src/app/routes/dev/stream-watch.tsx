import { data } from "react-router";
import { streamIdSchema } from "room-protocol";

import { createWatchController, StreamWatchPage } from "#/pages/stream-watch/index.ts";
import { APP_NAME } from "#/shared/config/index.ts";

import type { Route } from "./+types/stream-watch";

export const meta = ({ params }: Route.MetaArgs) => [
  { title: `Watch ${params.streamId} | ${APP_NAME}` },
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
  return { ...loaded, controller: createWatchController(loaded.streamId) };
};

clientLoader.hydrate = true as const;

export const HydrateFallback = () => <p>Getting the watch page ready…</p>;

const StreamWatch = ({ loaderData }: Route.ComponentProps) => <StreamWatchPage {...loaderData} />;

export default StreamWatch;
