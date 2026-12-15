import { createPublishClient, ProtoMoqPublishPage } from "#/pages/proto-moq-player/index.ts";

import type { Route } from "./+types/moq-publish";

export const meta = () => [{ title: "MoQ 送信 | karaokebu" }];

export const clientLoader = () => ({ client: createPublishClient() });

clientLoader.hydrate = true as const;

export const HydrateFallback = () => <p>送信ページを準備しています…</p>;

const ProtoMoqPublish = ({ loaderData }: Route.ComponentProps) => (
  <ProtoMoqPublishPage client={loaderData.client} />
);

export default ProtoMoqPublish;
