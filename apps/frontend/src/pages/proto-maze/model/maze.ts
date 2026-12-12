export type Side = "east" | "north" | "south" | "west";

export type MazeCell = {
  bridges: Side[];
  inMaze: boolean;
  links: number[];
  screenIndex: number;
  walls: Side[];
  x: number;
  y: number;
};

export type MazeGrid = {
  cols: number;
  first: number;
  rows: number;
  x: number;
  y: number;
};

export type Maze = {
  cellSize: number;
  cells: MazeCell[];
  distances: number[];
  goal: number;
  grids: MazeGrid[];
  routes: number[][];
  starts: number[];
};
