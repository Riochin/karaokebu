import { index, prefix, route, type RouteConfig } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("songs", "routes/songs.tsx"),
  ...prefix("proto", [
    index("routes/proto/index.tsx"),
    route("mock", "routes/proto/mock.tsx"),
    route("air-hockey", "routes/proto/air-hockey.tsx"),
  ]),
] satisfies RouteConfig;
