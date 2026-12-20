import type { Point2D } from "./types";

export const TABLE_POSITIONS: Point2D[] = [
  { x: -2.6, z: -1.4 },
  { x: 2.6, z: -1.4 },
  { x: -2.6, z: 2.4 },
  { x: 2.6, z: 2.4 },
  { x: 0, z: 0.4 },
];

export const TABLE_APPROACH_POSITIONS: Point2D[] = [
  { x: -4, z: -1 },
  { x: 4, z: -1 },
  { x: -4, z: 2 },
  { x: 4, z: 2 },
  { x: 0, z: 2 },
];

export const HOME_NODE: Point2D = { x: 0, z: -4 };
export const PICKUP_COUNTER_NODE: Point2D = { x: 0, z: -4 };
export const TRASH_SINK_NODE: Point2D = { x: 9, z: -4 };

const MIN_X = -10;
const MAX_X = 10;
const MIN_Z = -5;
const MAX_Z = 5;
const STEPS: Point2D[] = [{ x: 0, z: 1 }, { x: 1, z: 0 }, { x: 0, z: -1 }, { x: -1, z: 0 }];

/** BFS sobre una grilla de servicio, bloqueando el espacio ocupado por mesas. */
export function findWalkPath(start: Point2D, destination: Point2D, tableCount: number): Point2D[] {
  const origin = gridPoint(start);
  const target = gridPoint(destination);
  if (samePoint(origin, target)) return [];

  const queue: Point2D[] = [origin];
  const visited = new Set([key(origin)]);
  const previous = new Map<string, string>();
  const byKey = new Map<string, Point2D>([[key(origin), origin]]);

  for (let cursor = 0; cursor < queue.length; cursor++) {
    const current = queue[cursor];
    for (const step of STEPS) {
      const next = { x: current.x + step.x, z: current.z + step.z };
      const nextKey = key(next);
      if (visited.has(nextKey) || !inBounds(next)) continue;
      if (!samePoint(next, target) && isBlocked(next, tableCount)) continue;
      visited.add(nextKey);
      previous.set(nextKey, key(current));
      byKey.set(nextKey, next);
      if (samePoint(next, target)) return reconstructPath(nextKey, previous, byKey);
      queue.push(next);
    }
  }
  return [];
}

function reconstructPath(targetKey: string, previous: Map<string, string>, points: Map<string, Point2D>): Point2D[] {
  const path: Point2D[] = [];
  let cursor = targetKey;
  while (previous.has(cursor)) {
    path.unshift(points.get(cursor)!);
    cursor = previous.get(cursor)!;
  }
  return path;
}

function isBlocked(point: Point2D, tableCount: number): boolean {
  return TABLE_POSITIONS.slice(0, tableCount).some((table) => Math.abs(point.x - table.x) < 1.15 && Math.abs(point.z - table.z) < 1.15);
}

function gridPoint(point: Point2D): Point2D {
  return { x: Math.round(point.x), z: Math.round(point.z) };
}

function inBounds(point: Point2D): boolean {
  return point.x >= MIN_X && point.x <= MAX_X && point.z >= MIN_Z && point.z <= MAX_Z;
}

function samePoint(a: Point2D, b: Point2D): boolean {
  return a.x === b.x && a.z === b.z;
}

function key(point: Point2D): string {
  return `${point.x},${point.z}`;
}
