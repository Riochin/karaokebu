import { createVideoPuzzleStore, ProtoVideoPuzzlePage } from "#/pages/proto-video-puzzle/index.ts";

import type { Route } from "./+types/video-puzzle";

export const meta = () => [{ title: "動く映像パズル | karaokebu" }];

export const clientLoader = () => ({ store: createVideoPuzzleStore() });

clientLoader.hydrate = true as const;

export const HydrateFallback = () => <p>パズルを準備しています…</p>;

const ProtoVideoPuzzle = ({ loaderData }: Route.ComponentProps) => (
  <ProtoVideoPuzzlePage store={loaderData.store} />
);

export default ProtoVideoPuzzle;
