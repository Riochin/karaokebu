import type { Size } from "#/crop.ts";

export type PackedRect = { rotation: 0 | 90; x: number; y: number };

export type Packing = { exact: boolean; height: number; rects: PackedRect[]; width: number };

type Candidate = Omit<Packing, "exact">;

type Constraint = readonly [from: number, to: number, weight: number];

type Axis = { constraints: Constraint[]; extent: number[] };

const isBetter = (a: Size, b: Size) => {
  const sideA = Math.max(a.width, a.height);
  const sideB = Math.max(b.width, b.height);
  return sideA < sideB || (sideA === sideB && a.width * a.height < b.width * b.height);
};

const shelfPack = (
  oriented: readonly Size[],
  turned: readonly boolean[],
  limit: number,
): Candidate => {
  const rects = oriented.map((): PackedRect => ({ rotation: 0, x: 0, y: 0 }));
  const shelf = { height: 0, x: 0, y: 0 };
  let width = 0;
  for (const i of [...oriented.keys()].toSorted(
    (a, b) => oriented[b].height - oriented[a].height,
  )) {
    if (shelf.x > 0 && shelf.x + oriented[i].width > limit) {
      shelf.y += shelf.height;
      shelf.x = 0;
    }
    if (shelf.x === 0) {
      shelf.height = oriented[i].height;
    }
    rects[i] = { rotation: turned[i] ? 90 : 0, x: shelf.x, y: shelf.y };
    shelf.x += oriented[i].width;
    width = Math.max(width, shelf.x);
  }
  return { height: shelf.y + shelf.height, rects, width };
};

const greedyPacking = (sizes: readonly Size[]): Candidate =>
  [true, false]
    .flatMap((landscape) => {
      const turned = sizes.map(
        (size) => size.width !== size.height && size.width < size.height === landscape,
      );
      const oriented = sizes.map((size, i) =>
        turned[i] ? { height: size.width, width: size.height } : size,
      );
      const widths = oriented.toSorted((a, b) => b.height - a.height).map((size) => size.width);
      return widths.flatMap((_, from) =>
        widths.slice(from).map((__, length) =>
          shelfPack(
            oriented,
            turned,
            widths.slice(from, from + length + 1).reduce((sum, width) => sum + width, 0),
          ),
        ),
      );
    })
    .toSorted((a, b) => Number(isBetter(b, a)) - Number(isBetter(a, b)))[0];

const leastCoordinates = (count: number, constraints: readonly Constraint[]) => {
  const coordinates = Array.from({ length: count }, () => 0);
  for (let pass = 0; pass <= count; pass++) {
    let changed = false;
    for (const [from, to, weight] of constraints) {
      if (coordinates[from] + weight > coordinates[to]) {
        coordinates[to] = coordinates[from] + weight;
        changed = true;
      }
    }
    if (!changed) {
      return coordinates;
    }
  }
  return null;
};

export const packRects = (sizes: readonly Size[], timeLimitMs: number): Packing => {
  if (sizes.length === 0) {
    return { exact: true, height: 0, rects: [], width: 0 };
  }
  const deadline = performance.now() + timeLimitMs;
  const count = sizes.length;
  const minContact = Math.min(...sizes.flatMap((size) => [size.width, size.height]));
  const totalArea = sizes.reduce((sum, size) => sum + size.width * size.height, 0);
  const lowerBound = Math.max(
    Math.ceil(Math.sqrt(totalArea)),
    ...sizes.map((size) => Math.max(size.width, size.height)),
  );

  const x: Axis = { constraints: [], extent: sizes.map((size) => size.width) };
  const y: Axis = { constraints: [], extent: sizes.map((size) => size.height) };
  const placed = [0];
  const turned = sizes.map(() => false);
  let best = greedyPacking(sizes);
  let visited = 0;
  let timedOut = false;

  const search = (lastParentOrder: number, lastChild: number): void => {
    if (timedOut) {
      return;
    }
    if (visited++ % 64 === 0 && performance.now() >= deadline) {
      timedOut = true;
      return;
    }
    const xs = leastCoordinates(count, x.constraints);
    const ys = xs && leastCoordinates(count, y.constraints);
    if (!xs || !ys) {
      return;
    }
    const width = Math.max(...placed.map((i) => xs[i] + x.extent[i]));
    const height = Math.max(...placed.map((i) => ys[i] + y.extent[i]));
    const side = Math.max(width, height, lowerBound);
    const bestSide = Math.max(best.width, best.height);
    if (
      side > bestSide ||
      (side === bestSide && Math.max(width * height, totalArea) >= best.width * best.height)
    ) {
      return;
    }

    for (const [order, a] of placed.entries()) {
      for (const b of placed.slice(order + 1)) {
        if (
          xs[a] < xs[b] + x.extent[b] &&
          xs[b] < xs[a] + x.extent[a] &&
          ys[a] < ys[b] + y.extent[b] &&
          ys[b] < ys[a] + y.extent[a]
        ) {
          for (const [axis, before, after] of [
            [x, a, b],
            [x, b, a],
            [y, a, b],
            [y, b, a],
          ] as const) {
            axis.constraints.push([before, after, axis.extent[before]]);
            search(lastParentOrder, lastChild);
            axis.constraints.pop();
          }
          return;
        }
      }
    }

    if (placed.length === count) {
      best = {
        height,
        rects: sizes.map((_, i) => ({ rotation: turned[i] ? 90 : 0, x: xs[i], y: ys[i] })),
        width,
      };
      return;
    }

    for (let parentOrder = lastParentOrder; parentOrder < placed.length; parentOrder++) {
      const parent = placed[parentOrder];
      const firstChild = parentOrder === lastParentOrder ? lastChild + 1 : 0;
      for (const child of [...sizes.keys()].filter((i) => i >= firstChild && !placed.includes(i))) {
        const size = sizes[child];
        placed.push(child);
        for (const turn of size.width === size.height ? [false] : [false, true]) {
          turned[child] = turn;
          x.extent[child] = turn ? size.height : size.width;
          y.extent[child] = turn ? size.width : size.height;
          for (const [along, across, before, after] of [
            [x, y, parent, child],
            [x, y, child, parent],
            [y, x, parent, child],
            [y, x, child, parent],
          ] as const) {
            along.constraints.push(
              [before, after, along.extent[before]],
              [after, before, -along.extent[before]],
            );
            across.constraints.push(
              [before, after, minContact - across.extent[after]],
              [after, before, minContact - across.extent[before]],
            );
            search(parentOrder, child);
            along.constraints.length -= 2;
            across.constraints.length -= 2;
          }
        }
        placed.pop();
      }
    }
  };

  search(0, 0);
  return { ...best, exact: !timedOut };
};
