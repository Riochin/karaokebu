import { createWatchClient, ProtoMoqWatchPage } from "#/pages/proto-moq-player/index.ts";

import type { Route } from "./+types/moq-player";

export const meta = () => [{ title: "MoQ プレイヤー | karaokebu" }];

export const clientLoader = () => ({ client: createWatchClient() });

clientLoader.hydrate = true as const;

export const HydrateFallback = () => <p>プレイヤーを準備しています…</p>;

const ProtoMoqPlayer = ({ loaderData }: Route.ComponentProps) => (
  <ProtoMoqWatchPage client={loaderData.client} />
);

export default ProtoMoqPlayer;
