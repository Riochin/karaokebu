import { index, route, type RouteConfig } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("puzzles/new", "routes/puzzles-new.tsx"),
  route("puzzles/join", "routes/puzzles-join.tsx"),
  route("puzzles/:roomId", "routes/puzzle-tile.tsx"),
  route("puzzles/:roomId/admin/:step?/:mode?", "routes/puzzle-admin.tsx"),
] satisfies RouteConfig;
