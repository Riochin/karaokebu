import { index, route, type RouteConfig } from "@react-router/dev/routes";

export default [index("routes/home.tsx"), route("songs", "routes/songs.tsx")] satisfies RouteConfig;
