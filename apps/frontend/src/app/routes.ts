import { index, route, type RouteConfig } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("songs", "routes/songs.tsx"),
  route("check/screen-size", "routes/check-screen-size.tsx"),
] satisfies RouteConfig;
