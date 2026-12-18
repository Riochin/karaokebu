import { index, prefix, route, type RouteConfig } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("songs", "routes/songs.tsx"),
  ...prefix("proto", [index("routes/proto/index.tsx"), route("mock", "routes/proto/mock.tsx")]),
  route("rooms/new", "routes/rooms-new.tsx"),
  route("rooms/:roomId", "routes/room.tsx"),
  route("puzzles/new", "routes/puzzles-new.tsx"),
  route("puzzles/join", "routes/puzzles-join.tsx"),
  route("puzzles/:roomId", "routes/puzzle-tile.tsx"),
  route("puzzles/:roomId/admin", "routes/puzzle-admin.tsx"),
  route("streams/:streamId/publish", "routes/stream-publish.tsx"),
] satisfies RouteConfig;
