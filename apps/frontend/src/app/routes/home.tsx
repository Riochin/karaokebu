import { data } from "react-router";

import { HomePage } from "#/pages/home/index.ts";
import { apiContext } from "#/shared/api/index.ts";

import type { Route } from "./+types/home";

export const meta = () => [{ title: "karaokebu" }];

export const loader = async ({ context }: Route.LoaderArgs) => {
  const res = await context.get(apiContext).api.hello.$get({ query: { name: "karaokebu" } });
  if (!res.ok) {
    throw data("API error", { status: res.status });
  }
  return res.json();
};

const Home = ({ loaderData }: Route.ComponentProps) => <HomePage message={loaderData.message} />;

export default Home;
