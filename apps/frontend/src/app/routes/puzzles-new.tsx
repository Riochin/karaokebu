import { redirect } from "react-router";

export const loader = () => {
  const code = Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n % 10).join("");
  return redirect(`/puzzles/${code}/admin`);
};
