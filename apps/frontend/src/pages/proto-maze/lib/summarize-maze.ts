import type { Maze } from "#/pages/proto-maze/model/maze.ts";

export const summarizeMaze = (maze: Maze) => {
  const crossings = (route: number[]) =>
    route.filter(
      (index, order) =>
        order > 0 &&
        maze.cells.at(index)?.screenIndex !== maze.cells.at(route.at(order - 1) ?? -1)?.screenIndex,
    ).length;
  const connectedScreens = new Set(
    maze.cells.filter((cell) => cell.inMaze).map((cell) => cell.screenIndex),
  );
  return {
    cells: maze.cells.filter((cell) => cell.inMaze).length,
    crossings: maze.routes.map((route) => crossings(route)),
    lengths: maze.routes.map((route) => Math.max(0, route.length - 1)),
    unconnectedScreens: maze.grids.length - connectedScreens.size,
  };
};
