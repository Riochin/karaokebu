import { redirect } from "react-router";

import {
  createJoinScanner,
  PuzzleJoinPage,
  roomIdFromJoinText,
} from "#/pages/puzzle-join/index.ts";
import { APP_NAME } from "#/shared/config/index.ts";
import { LoadingScreen } from "#/shared/ui/index.ts";

import type { Route } from "./+types/puzzles-join";

export const meta = () => [{ title: `Join a room | ${APP_NAME}` }];

export const action = async ({ request }: Route.ActionArgs) => {
  const form = await request.formData();
  const code = form.get("code");
  const roomId = typeof code === "string" ? roomIdFromJoinText(code) : null;
  if (roomId === null) {
    return { rejected: true };
  }
  return redirect(`/puzzles/${roomId}`);
};

export const clientLoader = () => ({
  numpad: window.matchMedia("(pointer: coarse)").matches,
  scanner: createJoinScanner(),
});

clientLoader.hydrate = true as const;

export const shouldRevalidate = () => false;

export const HydrateFallback = () => <LoadingScreen message="Getting ready to join…" />;

const PuzzlesJoin = ({ actionData, loaderData }: Route.ComponentProps) => (
  <PuzzleJoinPage
    scanner={loaderData.scanner}
    numpad={loaderData.numpad}
    rejected={actionData?.rejected ?? false}
  />
);

export default PuzzlesJoin;
