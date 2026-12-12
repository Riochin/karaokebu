import { index, prefix, route, type RouteConfig } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("songs", "routes/songs.tsx"),
  ...prefix("proto", [
    index("routes/proto/index.tsx"),
    route("mock", "routes/proto/mock.tsx"),
    route("visual-quiz", "routes/proto/visual-quiz.tsx"),
  ]),
] satisfies RouteConfig;
