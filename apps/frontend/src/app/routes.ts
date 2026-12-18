import { index, layout, prefix, route, type RouteConfig } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("puzzles/new", "routes/puzzles-new.tsx"),
  route("puzzles/join", "routes/puzzles-join.tsx"),
  route("puzzles/:roomId", "routes/puzzle-tile.tsx"),
  route("puzzles/:roomId/admin", "routes/puzzle-admin.tsx"),
  layout(
    "routes/dev/layout.tsx",
    prefix("dev", [
      index("routes/dev/index.tsx"),
      route("songs", "routes/dev/songs.tsx"),
      route("proto", "routes/dev/proto/index.tsx"),
      route("proto/mock", "routes/dev/proto/mock.tsx"),
      route("rooms/new", "routes/dev/rooms-new.tsx"),
      route("rooms/:roomId", "routes/dev/room.tsx"),
      route("streams/:streamId/publish", "routes/dev/stream-publish.tsx"),
      route("streams/:streamId/watch", "routes/dev/stream-watch.tsx"),
    ]),
  ),
] satisfies RouteConfig;
