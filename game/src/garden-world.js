// garden-world.js — one run of Sunpetal Maze: the gardener, Sun Seeds hidden in
// dead ends, the locked golden EXIT, vine doors, hedge shears, the compass flower,
// the countdown, steps, score and grade. Rendering and input live elsewhere; this
// file only decides what happens, and queues sound events for the audio module.

import { PLAYER_SPEED, SEED_SCORE, STING_TIME_PENALTY, TERRACES } from './config.js';
import {
  directionByName, distanceMap, findPath, generateMaze, isWallPassable, wallKeyBetween,
} from './maze-generator.js';
import { createBeePatrols, updateBeePatrols } from './bee-patrols.js';
import { makeSeededRandom, shuffledCopy } from './random.js';

export function createGardenRun(levelIndex, seed) {
  const terrace = TERRACES[levelIndex];
  const maze = generateMaze(terrace, seed + levelIndex * 7919);
  const random = makeSeededRandom(seed ^ (0x5eed + levelIndex));
  const distances = distanceMap(maze, new Set(), maze.start, 0);

  // Sun Seeds live in dead ends, spread far apart and far from the start, so
  // collecting them all means genuinely exploring the wrong turns.
  const deadEndsByDistance = maze.deadEnds
    .map((cell) => ({ ...cell, distance: distances.get(cell.x + ',' + cell.y) || 0 }))
    .sort((a, b) => b.distance - a.distance);
  const seeds = [];
  for (const cell of shuffledCopy(random, deadEndsByDistance.slice(0, terrace.seeds * 3))) {
    if (seeds.length >= terrace.seeds) break;
    if (seeds.some((seedCell) => Math.abs(seedCell.x - cell.x) + Math.abs(seedCell.y - cell.y) < 4)) continue;
    seeds.push({ x: cell.x, y: cell.y, taken: false });
  }
  for (const cell of deadEndsByDistance) {
    if (seeds.length >= terrace.seeds) break;
    if (!seeds.some((seedCell) => seedCell.x === cell.x && seedCell.y === cell.y)) {
      seeds.push({ x: cell.x, y: cell.y, taken: false });
    }
  }

  // One pair of hedge shears waits somewhere off the direct route.
  const shearCandidates = shuffledCopy(random, deadEndsByDistance.filter((cell) =>
    !seeds.some((seedCell) => seedCell.x === cell.x && seedCell.y === cell.y)));
  const shearsPickup = shearCandidates.length > 0
    ? { x: shearCandidates[0].x, y: shearCandidates[0].y, taken: false }
    : null;

  const parSteps = estimateParSteps(maze, seeds);
  const state = {
    levelIndex, terrace, maze, seed,
    mode: 'playing', // title | playing | paused | won | champion | lost
    elapsed: 0,
    timeLeft: terrace.timeLimit,
    steps: 0,
    score: 0,
    parSteps,
    stings: 0,
    cutWalls: new Set(),
    shears: terrace.shears,
    shearsPickup,
    seeds,
    seedsTaken: 0,
    gateOpen: false,
    gateJustOpenedAt: -10,
    player: {
      cell: { ...maze.start }, px: maze.start.x, py: maze.start.y,
      facing: 'right', movingTo: null, walkPhase: 0,
      stunnedFor: 0, invulnerableFor: 0, knockbackTo: null,
    },
    heldDirection: null,
    clickPath: [],
    explored: new Set([maze.start.x + ',' + maze.start.y]),
    trail: [{ ...maze.start }],
    bees: createBeePatrols(maze, terrace, seed + levelIndex * 104729, distances),
    events: [],
    message: 'Collect every Sun Seed to open the golden EXIT!',
    messageUntil: 6,
    finalScore: 0,
    grade: '',
  };
  markExploredAround(state, maze.start);
  return state;
}

// A fair step par: the greedy seed-collecting route plus the walk to the gate.
function estimateParSteps(maze, seeds) {
  let cursor = maze.start;
  let total = 0;
  const remaining = seeds.slice();
  while (remaining.length > 0) {
    let bestIndex = 0;
    let bestLength = Infinity;
    remaining.forEach((seedCell, index) => {
      const path = findPath(maze, new Set(), cursor, seedCell, 0);
      const length = path ? path.length : 999;
      if (length < bestLength) { bestLength = length; bestIndex = index; }
    });
    total += bestLength;
    cursor = remaining.splice(bestIndex, 1)[0];
  }
  const toGate = findPath(maze, new Set(), cursor, maze.exit, 0);
  return total + (toGate ? toGate.length : 0);
}

export function markExploredAround(state, cell) {
  // The gardener sees the cell they stand in and the corridors opening off it,
  // so the Garden Map fills in exactly as fast as the garden is walked.
  state.explored.add(cell.x + ',' + cell.y);
  for (const dirName of ['up', 'right', 'down', 'left']) {
    const dir = directionByName(dirName);
    const nx = cell.x + dir.dx;
    const ny = cell.y + dir.dy;
    if (nx < 0 || ny < 0 || nx >= state.maze.cols || ny >= state.maze.rows) continue;
    if (isWallPassable(state.maze, state.cutWalls, cell.x, cell.y, dir, state.elapsed)) {
      state.explored.add(nx + ',' + ny);
    }
  }
}

export function compassTarget(state) {
  // The compass flower points at the nearest remaining seed (by maze route, not
  // straight line), and at the golden gate once every seed is gathered.
  if (state.gateOpen) return { cell: state.maze.exit, kind: 'gate' };
  let best = null;
  let bestLength = Infinity;
  for (const seedCell of state.seeds) {
    if (seedCell.taken) continue;
    const path = findPath(state.maze, state.cutWalls, state.player.cell, seedCell, state.elapsed);
    const length = path ? path.length : 9999;
    if (length < bestLength) { bestLength = length; best = seedCell; }
  }
  return best ? { cell: best, kind: 'seed', routeLength: bestLength } : { cell: state.maze.exit, kind: 'gate' };
}

export function requestStep(state, directionName) {
  state.heldDirection = directionName;
  state.clickPath = [];
  if (directionName) state.player.facing = directionName;
}

export function requestWalkTo(state, targetCell) {
  const path = findPath(state.maze, state.cutWalls, state.player.cell, targetCell, state.elapsed);
  if (path && path.length > 0) {
    state.clickPath = path;
    state.heldDirection = null;
    state.events.push('click-walk');
  }
}

// Space / E: spend one pair of shears to cut the hedge the gardener is facing.
// A cut hedge stays cut for the rest of the run: a permanent new shortcut.
export function cutHedgeAhead(state) {
  if (state.mode !== 'playing') return false;
  const dir = directionByName(state.player.facing);
  const nx = state.player.cell.x + dir.dx;
  const ny = state.player.cell.y + dir.dy;
  if (nx < 0 || ny < 0 || nx >= state.maze.cols || ny >= state.maze.rows) return false;
  const key = wallKeyBetween(state.player.cell.x, state.player.cell.y, dir);
  if (!state.maze.walls.has(key) || state.cutWalls.has(key) || state.maze.vines.has(key)) {
    setMessage(state, 'No hedge to cut that way — face a green wall.');
    return false;
  }
  if (state.shears <= 0) {
    setMessage(state, 'Out of shears! Find the spare pair in a dead end.');
    state.events.push('denied');
    return false;
  }
  state.shears -= 1;
  state.cutWalls.add(key);
  state.events.push('snip');
  setMessage(state, 'Snip! A new shortcut through the hedge.');
  markExploredAround(state, state.player.cell);
  return true;
}

function setMessage(state, text) {
  state.message = text;
  state.messageUntil = state.elapsed + 3.2;
}

function arriveAtCell(state, cell) {
  state.player.cell = { x: cell.x, y: cell.y };
  state.steps += 1;
  state.trail.push({ x: cell.x, y: cell.y });
  if (state.trail.length > 900) state.trail.splice(0, state.trail.length - 900);
  markExploredAround(state, cell);

  for (const seedCell of state.seeds) {
    if (!seedCell.taken && seedCell.x === cell.x && seedCell.y === cell.y) {
      seedCell.taken = true;
      state.seedsTaken += 1;
      state.score += SEED_SCORE;
      state.events.push('seed');
      if (state.seedsTaken >= state.seeds.length) {
        state.gateOpen = true;
        state.gateJustOpenedAt = state.elapsed;
        state.events.push('gate-open');
        setMessage(state, 'Every Sun Seed gathered — the golden EXIT is open!');
      } else {
        setMessage(state, 'Sun Seed ' + state.seedsTaken + ' of ' + state.seeds.length + ' gathered.');
      }
    }
  }

  if (state.shearsPickup && !state.shearsPickup.taken
    && state.shearsPickup.x === cell.x && state.shearsPickup.y === cell.y) {
    state.shearsPickup.taken = true;
    state.shears += 1;
    state.events.push('shears');
    setMessage(state, 'Spare hedge shears! Press Space facing a hedge to cut it.');
  }

  if (cell.x === state.maze.exit.x && cell.y === state.maze.exit.y) {
    if (state.gateOpen) finishRun(state);
    else {
      state.events.push('denied');
      setMessage(state, 'The gate is locked — ' + (state.seeds.length - state.seedsTaken)
        + ' Sun Seed(s) still hidden in dead ends.');
    }
  }
}

function finishRun(state) {
  const timeBonus = Math.round(state.timeLeft) * 10;
  const efficiencyBonus = Math.max(0, state.parSteps - state.steps) * 5;
  state.finalScore = state.score + timeBonus + efficiencyBonus;
  state.score = state.finalScore;
  const ratio = state.finalScore / Math.max(1, state.seeds.length * SEED_SCORE + state.terrace.timeLimit * 10);
  state.grade = ratio >= 0.72 ? 'S' : ratio >= 0.58 ? 'A' : ratio >= 0.42 ? 'B' : 'C';
  state.mode = state.levelIndex >= TERRACES.length - 1 ? 'champion' : 'won';
  state.events.push('win');
}

function applySting(state) {
  state.stings += 1;
  state.timeLeft = Math.max(0, state.timeLeft - STING_TIME_PENALTY);
  state.player.stunnedFor = 0.7;
  state.player.invulnerableFor = 2.2;
  state.clickPath = [];
  // Knockback: bounced back along the golden trail to the previous cell.
  const previous = state.trail.length > 1 ? state.trail[state.trail.length - 2] : state.player.cell;
  state.player.knockbackTo = { ...previous };
  state.events.push('sting');
  setMessage(state, 'Stung! −' + STING_TIME_PENALTY + ' seconds. Mind the bees!');
}

export function updateGardenRun(state, deltaSeconds) {
  if (state.mode !== 'playing') return;
  state.elapsed += deltaSeconds;
  state.timeLeft -= deltaSeconds;
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    state.mode = 'lost';
    state.events.push('lose');
    return;
  }

  const player = state.player;
  player.invulnerableFor = Math.max(0, player.invulnerableFor - deltaSeconds);
  player.stunnedFor = Math.max(0, player.stunnedFor - deltaSeconds);

  if (player.knockbackTo) {
    movePlayerToward(state, player.knockbackTo, PLAYER_SPEED * 1.6, deltaSeconds, () => {
      player.cell = { ...player.knockbackTo };
      player.knockbackTo = null;
      player.movingTo = null;
    });
  } else if (player.stunnedFor <= 0) {
    if (!player.movingTo) chooseNextStep(state);
    if (player.movingTo) {
      const target = player.movingTo;
      movePlayerToward(state, target, PLAYER_SPEED, deltaSeconds, () => {
        player.movingTo = null;
        arriveAtCell(state, target);
      });
    }
  }

  if (updateBeePatrols(state, deltaSeconds)) applySting(state);
}

function chooseNextStep(state) {
  const player = state.player;
  if (state.clickPath.length > 0) {
    const next = state.clickPath[0];
    const dx = next.x - player.cell.x;
    const dy = next.y - player.cell.y;
    const dir = Math.abs(dx) + Math.abs(dy) === 1
      ? directionByName(dx === 1 ? 'right' : dx === -1 ? 'left' : dy === 1 ? 'down' : 'up')
      : null;
    if (dir && isWallPassable(state.maze, state.cutWalls, player.cell.x, player.cell.y, dir, state.elapsed)) {
      player.facing = dir.name;
      player.movingTo = { ...next };
      state.clickPath.shift();
    } else {
      // A vine door closed on the clicked route: replan to the same goal.
      const goal = state.clickPath[state.clickPath.length - 1];
      const replanned = findPath(state.maze, state.cutWalls, player.cell, goal, state.elapsed);
      state.clickPath = replanned || [];
      if (state.clickPath.length === 0) setMessage(state, 'That way is closed for now — the vines will shift.');
    }
    return;
  }
  if (state.heldDirection) {
    const dir = directionByName(state.heldDirection);
    const nx = player.cell.x + dir.dx;
    const ny = player.cell.y + dir.dy;
    if (nx >= 0 && ny >= 0 && nx < state.maze.cols && ny < state.maze.rows
      && isWallPassable(state.maze, state.cutWalls, player.cell.x, player.cell.y, dir, state.elapsed)) {
      player.movingTo = { x: nx, y: ny };
    }
  }
}

function movePlayerToward(state, target, speed, deltaSeconds, onArrive) {
  const player = state.player;
  const dx = target.x - player.px;
  const dy = target.y - player.py;
  const distance = Math.hypot(dx, dy);
  const step = speed * deltaSeconds;
  player.walkPhase += deltaSeconds * 11;
  if (distance <= step) {
    player.px = target.x;
    player.py = target.y;
    onArrive();
  } else {
    player.px += (dx / distance) * step;
    player.py += (dy / distance) * step;
    if (Math.floor(player.walkPhase / Math.PI) !== Math.floor((player.walkPhase - deltaSeconds * 11) / Math.PI)) {
      state.events.push('step');
    }
  }
}

export function formatClock(seconds) {
  const whole = Math.max(0, Math.ceil(seconds));
  return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0');
}
