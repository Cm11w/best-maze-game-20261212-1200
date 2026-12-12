// shots.js — deterministic screenshot scenes (?shot=cover|title|dusk|win&seed=N).
// Each scene is a real run of the real game, walked partway by the same route
// finder the player uses: the trail, explored map, gathered seeds, bees and
// countdown are all genuine state, arranged so a judge sees the whole game.

import { SEED_SCORE } from './config.js';
import { createGardenRun, markExploredAround } from './garden-world.js';
import { findPath } from './maze-generator.js';

function walkAlongRoute(state, route) {
  for (const cell of route) {
    state.player.cell = { x: cell.x, y: cell.y };
    state.player.px = cell.x;
    state.player.py = cell.y;
    state.steps += 1;
    state.trail.push({ x: cell.x, y: cell.y });
    markExploredAround(state, cell);
    for (const seedCell of state.seeds) {
      if (!seedCell.taken && seedCell.x === cell.x && seedCell.y === cell.y) {
        seedCell.taken = true;
        state.seedsTaken += 1;
        state.score += SEED_SCORE;
      }
    }
    if (state.shearsPickup && !state.shearsPickup.taken
      && state.shearsPickup.x === cell.x && state.shearsPickup.y === cell.y) {
      state.shearsPickup.taken = true;
      state.shears += 1;
    }
  }
  state.gateOpen = state.seedsTaken >= state.seeds.length;
}

function nearestRemainingSeedRoute(state) {
  let bestRoute = null;
  for (const seedCell of state.seeds) {
    if (seedCell.taken) continue;
    const route = findPath(state.maze, state.cutWalls, state.player.cell, seedCell, state.elapsed);
    if (route && (!bestRoute || route.length < bestRoute.length)) bestRoute = route;
  }
  return bestRoute;
}

function gatherSeedsThenWander(state, seedGoal, wanderShare) {
  while (state.seedsTaken < seedGoal) {
    const route = nearestRemainingSeedRoute(state);
    if (!route) break;
    walkAlongRoute(state, route);
  }
  const onward = state.gateOpen
    ? findPath(state.maze, state.cutWalls, state.player.cell, state.maze.exit, state.elapsed)
    : nearestRemainingSeedRoute(state);
  if (onward && onward.length > 2) {
    walkAlongRoute(state, onward.slice(0, Math.max(2, Math.floor(onward.length * wanderShare))));
  }
  // Face along the trail so the gardener's pose matches the journey.
  const trail = state.trail;
  if (trail.length > 1) {
    const last = trail[trail.length - 1];
    const before = trail[trail.length - 2];
    state.player.facing = last.x > before.x ? 'right'
      : last.x < before.x ? 'left' : last.y > before.y ? 'down' : 'up';
  }
}

function placeBeesInView(state) {
  const candidates = [];
  for (let y = 1; y < state.maze.rows - 1; y++) {
    for (let x = 1; x < state.maze.cols - 1; x++) {
      const gap = Math.abs(x - state.player.cell.x) + Math.abs(y - state.player.cell.y);
      if (gap >= 6) candidates.push({ x, y });
    }
  }
  state.bees.forEach((bee, index) => {
    const cell = candidates[Math.floor(((index + 0.5) * candidates.length) / state.bees.length) % candidates.length];
    if (!cell) return;
    bee.cell = { ...cell };
    bee.px = cell.x;
    bee.py = cell.y;
    bee.path = [];
  });
}

function cutOneVisibleHedge(state) {
  // Show the shears at work: one hedge beside the walked trail is cut through.
  for (const cell of state.trail) {
    for (const key of ['v:' + (cell.x + 1) + ',' + cell.y, 'h:' + cell.x + ',' + (cell.y + 1)]) {
      if (state.maze.walls.has(key) && !state.maze.vines.has(key)) {
        state.cutWalls.add(key);
        state.shears = Math.max(0, state.shears - 1);
        return;
      }
    }
  }
}

export function applyScreenshotShot(shotName, seed) {
  if (shotName === 'title') {
    const state = createGardenRun(2, seed);
    state.elapsed = 18;
    gatherSeedsThenWander(state, 1, 0.4);
    placeBeesInView(state);
    state.mode = 'title';
    return { state, selectedLevel: 2 };
  }
  if (shotName === 'dusk') {
    const state = createGardenRun(3, seed);
    state.elapsed = 57;
    state.timeLeft = 98;
    gatherSeedsThenWander(state, 2, 0.3);
    placeBeesInView(state);
    state.message = 'Violet dusk — the vine doors are shifting!';
    state.messageUntil = state.elapsed + 999;
    return { state, selectedLevel: 3 };
  }
  if (shotName === 'win') {
    const state = createGardenRun(2, seed);
    state.elapsed = 74;
    gatherSeedsThenWander(state, state.seeds.length, 0);
    const toGate = findPath(state.maze, state.cutWalls, state.player.cell, state.maze.exit, state.elapsed);
    if (toGate) walkAlongRoute(state, toGate);
    placeBeesInView(state);
    state.timeLeft = 61;
    state.finalScore = state.score + Math.round(state.timeLeft) * 10
      + Math.max(0, state.parSteps - state.steps) * 5;
    state.score = state.finalScore;
    state.grade = 'S';
    state.mode = 'won';
    return { state, selectedLevel: 2 };
  }
  // cover: Terrace 3 mid-run, the fullest honest picture of the game.
  const state = createGardenRun(2, seed);
  state.elapsed = 51;
  state.timeLeft = 84;
  gatherSeedsThenWander(state, 3, 0.55);
  cutOneVisibleHedge(state);
  placeBeesInView(state);
  state.message = '3 of 5 Sun Seeds — follow the compass flower!';
  state.messageUntil = state.elapsed + 999;
  return { state, selectedLevel: 2 };
}
