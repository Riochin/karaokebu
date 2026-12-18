import { data, redirect } from "react-router";

import { SongsPage } from "#/pages/songs/index.ts";
import { apiContext } from "#/shared/api/index.ts";
import { APP_NAME } from "#/shared/config/index.ts";

import type { Route } from "./+types/songs";

export const meta = () => [{ title: `Songs | ${APP_NAME}` }];

export const loader = async ({ context, request }: Route.LoaderArgs) => {
  const q = new URL(request.url).searchParams.get("q") ?? "";
  const res = await context.get(apiContext).api.songs.$get({ query: q ? { q } : {} });
  if (!res.ok) {
    throw data("API error", { status: res.status });
  }
  const { songs } = await res.json();
  return { q, songs };
};

const field = (formData: FormData, name: string) => {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
};

export const action = async ({ context, request }: Route.ActionArgs) => {
  const formData = await request.formData();
  const res = await context.get(apiContext).api.songs.$post({
    json: { artist: field(formData, "artist"), title: field(formData, "title") },
  });
  if (!res.ok) {
    const { issues } = await res.json();
    return data({ errors: issues }, { status: res.status });
  }
  return redirect("/dev/songs");
};

const Songs = ({ loaderData, actionData }: Route.ComponentProps) => (
  <SongsPage songs={loaderData.songs} q={loaderData.q} errors={actionData?.errors} />
);

export default Songs;
