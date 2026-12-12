import { redirect } from "react-router";

export const loader = () => redirect(`/puzzles/${crypto.randomUUID().slice(0, 8)}/admin`);
