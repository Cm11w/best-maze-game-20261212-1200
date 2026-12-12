// bee-patrols.js — the garden's striped guards. Each bee picks a far corridor
// cell, walks the real maze route to it (closed vine doors included), then picks
// another. Touching the gardener costs time, never a life: the run is timed.

import { findPath } from './maze-generator.js';
import { makeSeededRandom, randomInt } from './random.js';

export function createBeePatrols(maze, terrace, seed, distanceFromStart) {
  const random = makeSeededRandom(seed ^ 0xbee5);
  const farCells = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const distance = distanceFromStart.get(x + ',' + y) || 0;
      if (distance >= Math.floor((maze.cols + maze.rows) / 2)) farCells.push({ x, y, distance });
    }
  }
  farCells.sort((a, b) => b.distance - a.distance);
  const bees = [];
  for (let i = 0; i < terrace.bees; i++) {
    const home = farCells.length > 0
      ? farCells[Math.floor((i * farCells.length) / Math.max(1, terrace.bees)) % farCells.length]
      : { x: maze.exit.x, y: maze.exit.y };
    bees.push({
      cell: { x: home.x, y: home.y },
      px: home.x, py: home.y, // smooth position in cell units
      path: [],
      speed: terrace.beeSpeed * (0.9 + random() * 0.25),
      wingPhase: random() * Math.PI * 2,
      random,
    });
  }
  return bees;
}

function choosePatrolTarget(bee, maze, cutWalls, timeSeconds) {
  for (let attempt = 0; attempt < 24; attempt++) {
    const target = {
      x: randomInt(bee.random, maze.cols),
      y: randomInt(bee.random, maze.rows),
    };
    const manhattan = Math.abs(target.x - bee.cell.x) + Math.abs(target.y - bee.cell.y);
    if (manhattan < 5) continue;
    const path = findPath(maze, cutWalls, bee.cell, target, timeSeconds);
    if (path && path.length >= 4) { bee.path = path; return; }
  }
  bee.path = [];
}

// Moves every bee along its route. Returns true when a bee reaches the gardener
// this tick (the world decides what a sting costs).
export function updateBeePatrols(state, deltaSeconds) {
  const { maze, cutWalls, bees, player } = state;
  let stung = false;
  for (const bee of bees) {
    bee.wingPhase += deltaSeconds * 42;
    if (bee.path.length === 0) choosePatrolTarget(bee, maze, cutWalls, state.elapsed);
    const next = bee.path[0];
    if (next) {
      const dx = next.x - bee.px;
      const dy = next.y - bee.py;
      const distance = Math.hypot(dx, dy);
      const step = bee.speed * deltaSeconds;
      if (distance <= step) {
        bee.px = next.x;
        bee.py = next.y;
        bee.cell = { x: next.x, y: next.y };
        bee.path.shift();
        // A vine door may have closed on the rest of the route: replan from here.
        if (bee.path.length > 0) {
          const goal = bee.path[bee.path.length - 1];
          const replanned = findPath(maze, cutWalls, bee.cell, goal, state.elapsed);
          bee.path = replanned && replanned.length > 0 ? replanned : [];
        }
      } else {
        bee.px += (dx / distance) * step;
        bee.py += (dy / distance) * step;
      }
    }
    const gapToPlayer = Math.hypot(bee.px - player.px, bee.py - player.py);
    if (gapToPlayer < 0.42 && player.invulnerableFor <= 0 && player.stunnedFor <= 0) {
      stung = true;
    }
  }
  return stung;
}
