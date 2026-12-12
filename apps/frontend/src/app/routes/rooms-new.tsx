import { redirect } from "react-router";

export const loader = () => redirect(`/rooms/${crypto.randomUUID().slice(0, 8)}`);
