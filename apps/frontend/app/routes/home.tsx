import { data } from "react-router";

import { apiContext } from "#/lib/api.ts";

import type { Route } from "./+types/home";

export const meta = () => [{ title: "karaokebu" }];

export const loader = async ({ context }: Route.LoaderArgs) => {
  const res = await context.get(apiContext).api.hello.$get({ query: { name: "karaokebu" } });
  if (!res.ok) {
    throw data("API error", { status: res.status });
  }
  return res.json();
};

const Home = ({ loaderData }: Route.ComponentProps) => <h1>{loaderData.message}</h1>;

export default Home;
