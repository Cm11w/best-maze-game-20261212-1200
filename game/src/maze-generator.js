// maze-generator.js — grows one seeded hedge maze per terrace and answers every
// "can I walk from this cell to that one" question (player, bees, click-to-walk,
// compass). Vine doors sit on ordinary walls, so the maze is always solvable
// without them: an open vine is a shortcut, never the only way through.

import { makeSeededRandom, randomInt, shuffledCopy } from './random.js';

export const DIRECTIONS = [
  { name: 'up', dx: 0, dy: -1 },
  { name: 'right', dx: 1, dy: 0 },
  { name: 'down', dx: 0, dy: 1 },
  { name: 'left', dx: -1, dy: 0 },
];

export function directionByName(name) {
  return DIRECTIONS.find((dir) => dir.name === name) || DIRECTIONS[1];
}

// Wall identity: 'v:x,y' is the vertical wall left of cell (x,y), x in 0..cols;
// 'h:x,y' is the horizontal wall above cell (x,y), y in 0..rows.
export function wallKeyBetween(x, y, dir) {
  if (dir.name === 'left') return 'v:' + x + ',' + y;
  if (dir.name === 'right') return 'v:' + (x + 1) + ',' + y;
  if (dir.name === 'up') return 'h:' + x + ',' + y;
  return 'h:' + x + ',' + (y + 1);
}

export function parseWallKey(key) {
  const [kind, rest] = key.split(':');
  const [x, y] = rest.split(',').map(Number);
  return { kind, x, y };
}

export function generateMaze(terrace, seed) {
  const random = makeSeededRandom(seed);
  const cols = terrace.cols;
  const rows = terrace.rows;
  const walls = new Set();
  for (let x = 0; x <= cols; x++) for (let y = 0; y < rows; y++) walls.add('v:' + x + ',' + y);
  for (let x = 0; x < cols; x++) for (let y = 0; y <= rows; y++) walls.add('h:' + x + ',' + y);

  // Recursive-backtracker carve: a perfect maze first, then a few loops knocked
  // through so a wrong turn costs time instead of forcing a full backtrack.
  const visited = new Set(['0,' + (rows - 1)]);
  const stack = [{ x: 0, y: rows - 1 }];
  while (stack.length > 0) {
    const cell = stack[stack.length - 1];
    const options = DIRECTIONS
      .map((dir) => ({ dir, x: cell.x + dir.dx, y: cell.y + dir.dy }))
      .filter((next) => next.x >= 0 && next.y >= 0 && next.x < cols && next.y < rows
        && !visited.has(next.x + ',' + next.y));
    if (options.length === 0) { stack.pop(); continue; }
    const chosen = options[randomInt(random, options.length)];
    walls.delete(wallKeyBetween(cell.x, cell.y, chosen.dir));
    visited.add(chosen.x + ',' + chosen.y);
    stack.push({ x: chosen.x, y: chosen.y });
  }

  const internalWalls = () => [...walls].filter((key) => {
    const wall = parseWallKey(key);
    return wall.kind === 'v'
      ? wall.x > 0 && wall.x < cols
      : wall.y > 0 && wall.y < rows;
  });

  for (const key of shuffledCopy(random, internalWalls()).slice(0, terrace.loops)) {
    walls.delete(key);
  }

  const start = { x: 0, y: rows - 1 };
  const exit = { x: cols - 1, y: 0 };
  const maze = { cols, rows, walls, vines: new Map(), start, exit, seed };

  // Vine doors: chosen from walls that join two well-connected cells, spread out,
  // each with its own phase so the garden keeps shifting instead of pulsing as one.
  const vineCandidates = shuffledCopy(random, internalWalls().filter((key) => {
    const wall = parseWallKey(key);
    const a = wall.kind === 'v' ? { x: wall.x - 1, y: wall.y } : { x: wall.x, y: wall.y - 1 };
    const b = wall.kind === 'v' ? { x: wall.x, y: wall.y } : { x: wall.x, y: wall.y };
    const nearStartOrExit = [a, b].some((cell) =>
      Math.abs(cell.x - start.x) + Math.abs(cell.y - start.y) < 3
      || Math.abs(cell.x - exit.x) + Math.abs(cell.y - exit.y) < 3);
    return !nearStartOrExit;
  }));
  const placedVineCells = [];
  for (const key of vineCandidates) {
    if (maze.vines.size >= terrace.vines) break;
    const wall = parseWallKey(key);
    if (placedVineCells.some((cell) => Math.abs(cell.x - wall.x) + Math.abs(cell.y - wall.y) < 4)) continue;
    placedVineCells.push(wall);
    maze.vines.set(key, {
      key,
      period: 7 + random() * 2,
      phase: random() * 7,
      openSpan: 0.52,
    });
  }

  maze.deadEnds = collectDeadEnds(maze);
  return maze;
}

export function collectDeadEnds(maze) {
  const deadEnds = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const openCount = DIRECTIONS.filter((dir) => !maze.walls.has(wallKeyBetween(x, y, dir))).length;
      const isStartOrExit = (x === maze.start.x && y === maze.start.y)
        || (x === maze.exit.x && y === maze.exit.y);
      if (openCount === 1 && !isStartOrExit) deadEnds.push({ x, y });
    }
  }
  return deadEnds;
}

// A vine door is open for openSpan of its cycle. timeToFlip counts down to the
// next change so the renderer can telegraph it (blink + pips) before it moves.
export function vineDoorState(vine, timeSeconds) {
  const cycle = ((timeSeconds + vine.phase) % vine.period) / vine.period;
  const open = cycle < vine.openSpan;
  const secondsToFlip = open
    ? (vine.openSpan - cycle) * vine.period
    : (1 - cycle) * vine.period;
  return { open, secondsToFlip, telegraphing: secondsToFlip < 0.9 };
}

export function isWallPassable(maze, cutWalls, x, y, dir, timeSeconds) {
  const key = wallKeyBetween(x, y, dir);
  if (cutWalls.has(key)) return true;
  const vine = maze.vines.get(key);
  if (vine) return vineDoorState(vine, timeSeconds).open;
  return !maze.walls.has(key);
}

export function passableNeighbours(maze, cutWalls, x, y, timeSeconds) {
  const neighbours = [];
  for (const dir of DIRECTIONS) {
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
    if (isWallPassable(maze, cutWalls, x, y, dir, timeSeconds)) {
      neighbours.push({ x: nx, y: ny, dir });
    }
  }
  return neighbours;
}

// Breadth-first route between two cells, honouring closed vine doors right now.
// Returns the list of cells to step through (excluding the start), or null.
export function findPath(maze, cutWalls, from, to, timeSeconds) {
  if (from.x === to.x && from.y === to.y) return [];
  const queue = [{ x: from.x, y: from.y }];
  const cameFrom = new Map([[from.x + ',' + from.y, null]]);
  while (queue.length > 0) {
    const cell = queue.shift();
    for (const next of passableNeighbours(maze, cutWalls, cell.x, cell.y, timeSeconds)) {
      const id = next.x + ',' + next.y;
      if (cameFrom.has(id)) continue;
      cameFrom.set(id, cell);
      if (next.x === to.x && next.y === to.y) {
        const path = [];
        let cursor = next;
        while (cursor && !(cursor.x === from.x && cursor.y === from.y)) {
          path.unshift({ x: cursor.x, y: cursor.y });
          cursor = cameFrom.get(cursor.x + ',' + cursor.y);
        }
        return path;
      }
      queue.push(next);
    }
  }
  return null;
}

// Distance map from one cell, for placing seeds, shears and bee patrols far apart.
export function distanceMap(maze, cutWalls, from, timeSeconds) {
  const distances = new Map([[from.x + ',' + from.y, 0]]);
  const queue = [{ x: from.x, y: from.y }];
  while (queue.length > 0) {
    const cell = queue.shift();
    const here = distances.get(cell.x + ',' + cell.y);
    for (const next of passableNeighbours(maze, cutWalls, cell.x, cell.y, timeSeconds)) {
      const id = next.x + ',' + next.y;
      if (distances.has(id)) continue;
      distances.set(id, here + 1);
      queue.push(next);
    }
  }
  return distances;
}
