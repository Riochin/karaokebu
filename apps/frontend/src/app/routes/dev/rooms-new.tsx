import { redirect } from "react-router";

export const loader = () => redirect(`/dev/rooms/${crypto.randomUUID().slice(0, 8)}`);
