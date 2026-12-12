// main.js — boots Sunpetal Maze: fits the 1280×800 garden to the window, runs the
// frame loop, routes input actions to the world, drains sound events, and handles
// the deterministic ?shot= scenes used for the entry screenshots.

import { VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import {
  createGardenRun, cutHedgeAhead, formatClock, requestStep, requestWalkTo, updateGardenRun,
} from './garden-world.js';
import { cellAtPixel, drawBackdrop, drawGarden } from './render-garden.js';
import { drawGardenPanel, drawHud, drawOverlay, hudButtons, overlayButtons } from './render-hud.js';
import { attachInputControls } from './input-controls.js';
import { GardenAudio } from './garden-audio.js';
import { applyScreenshotShot } from './shots.js';

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
const ctx = canvas.getContext('2d');
const audio = new GardenAudio();
const ui = { muted: false, selectedLevel: 0 };

const query = new URLSearchParams(window.location.search);
const shotName = query.get('shot');
const baseSeed = Number(query.get('seed')) || 20261212;
let runCount = 0;
let state;
let frozenForShot = false;

if (shotName) {
  const shot = applyScreenshotShot(shotName, baseSeed);
  state = shot.state;
  ui.selectedLevel = shot.selectedLevel;
  frozenForShot = true;
} else {
  state = createGardenRun(0, baseSeed);
  state.mode = 'title';
}

function startRun(levelIndex) {
  runCount += 1;
  ui.selectedLevel = levelIndex;
  state = createGardenRun(levelIndex, baseSeed + runCount * 131);
  state.mode = 'playing';
  announce();
}

function showTitle(levelIndex) {
  ui.selectedLevel = levelIndex;
  state = createGardenRun(levelIndex, baseSeed + runCount * 131);
  state.mode = 'title';
  announce();
}

function announce() {
  statusLine.textContent = state.mode === 'title'
    ? 'Sunpetal Maze title screen. Choose a terrace and start.'
    : state.terrace.name + '. ' + state.seedsTaken + ' of ' + state.seeds.length
      + ' Sun Seeds. ' + formatClock(state.timeLeft) + ' left.';
}

function buttonAt(buttons, x, y) {
  return buttons.find((button) =>
    x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h);
}

function pressButton(buttonId) {
  if (buttonId === 'pause') return togglePause();
  if (buttonId === 'mute') return toggleMute();
  if (buttonId.startsWith('level-')) return showTitle(Number(buttonId.split('-')[1]));
  if (buttonId === 'start') return startRun(ui.selectedLevel);
  if (buttonId === 'next') return startRun(Math.min(4, state.levelIndex + 1));
  if (buttonId === 'again') return startRun(0);
  if (buttonId === 'replay' || buttonId === 'retry' || buttonId === 'restart') {
    return startRun(state.levelIndex);
  }
  if (buttonId === 'resume') { state.mode = 'playing'; return announce(); }
  if (buttonId === 'title') return showTitle(state.levelIndex);
  return undefined;
}

function togglePause() {
  if (state.mode === 'playing') state.mode = 'paused';
  else if (state.mode === 'paused') state.mode = 'playing';
  announce();
}

function toggleMute() {
  audio.unlock();
  ui.muted = audio.toggleMute();
}

const actions = {
  firstInteraction() {
    audio.unlock();
  },
  holdDirection(directionName) {
    if (state.mode === 'playing') requestStep(state, directionName);
  },
  cutHedge() {
    if (state.mode === 'playing') cutHedgeAhead(state);
  },
  togglePause,
  toggleMute,
  restart() {
    if (state.mode !== 'title') startRun(state.levelIndex);
  },
  confirm() {
    if (state.mode === 'title') startRun(ui.selectedLevel);
    else if (state.mode === 'won') startRun(Math.min(4, state.levelIndex + 1));
    else if (state.mode === 'champion') startRun(0);
    else if (state.mode === 'lost') startRun(state.levelIndex);
    else if (state.mode === 'paused') togglePause();
  },
  selectLevel(levelIndex) {
    if (state.mode === 'title') showTitle(levelIndex);
  },
  pointerDown(x, y) {
    const hudButton = buttonAt(hudButtons(), x, y);
    if (hudButton) return pressButton(hudButton.id);
    const overlayButton = buttonAt(overlayButtons(state), x, y);
    if (overlayButton) return pressButton(overlayButton.id);
    if (state.mode === 'playing') {
      const cell = cellAtPixel(state, x, y);
      if (cell) requestWalkTo(state, cell);
    }
    return undefined;
  },
};

// Fit the logical 1280×800 garden into the window, letterboxed, crisp on retina.
let viewScale = 1;
let viewOffsetX = 0;
let viewOffsetY = 0;
function fitCanvasToWindow() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * ratio);
  canvas.height = Math.floor(window.innerHeight * ratio);
  viewScale = Math.min(canvas.width / VIEW_WIDTH, canvas.height / VIEW_HEIGHT);
  viewOffsetX = (canvas.width - VIEW_WIDTH * viewScale) / 2;
  viewOffsetY = (canvas.height - VIEW_HEIGHT * viewScale) / 2;
}
window.addEventListener('resize', fitCanvasToWindow);
fitCanvasToWindow();

attachInputControls(canvas, (clientX, clientY) => {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  return {
    x: (clientX * ratio - viewOffsetX) / viewScale,
    y: (clientY * ratio - viewOffsetY) / viewScale,
  };
}, actions);

let lastFrameAt = performance.now();
let announcedMode = '';
function frame(nowMs) {
  const deltaSeconds = Math.min(0.05, (nowMs - lastFrameAt) / 1000);
  lastFrameAt = nowMs;
  const now = nowMs / 1000;

  if (!frozenForShot) {
    updateGardenRun(state, deltaSeconds);
    for (const eventName of state.events.splice(0)) audio.playEvent(eventName);
    audio.updateAmbience(state.mode === 'playing');
    if (state.mode !== announcedMode) {
      announcedMode = state.mode;
      announce();
    }
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#274d2b';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(viewScale, 0, 0, viewScale, viewOffsetX, viewOffsetY);
  drawBackdrop(ctx, state, now);
  drawGarden(ctx, state, now);
  drawGardenPanel(ctx, state, now);
  drawHud(ctx, state, ui, now);
  drawOverlay(ctx, state, ui, now);
  requestAnimationFrame(frame);
}
announce();
requestAnimationFrame(frame);
