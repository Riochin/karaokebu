import { api } from "#/lib/api.ts";

export const Hello = async () => {
  const res = await api().api.hello.$get({ query: { name: "karaokebu" } });
  if (!res.ok) {
    return <p>API error: {res.status}</p>;
  }
  const { message } = await res.json();
  return <h1>{message}</h1>;
};
