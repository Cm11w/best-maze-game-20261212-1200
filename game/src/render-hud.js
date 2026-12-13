// render-hud.js — the frame around the garden: the big readable HUD strip (terrace,
// countdown, seeds, steps, score, shears), the right-hand Garden Map panel that
// fills in as corridors are explored, its legend and controls, and every overlay
// screen (title, pause, terrace clear, champion, time up). Buttons are declared
// once here so drawing and clicking can never disagree about where they are.

import { AMBER, GOLD, GOLD_BRIGHT, PANEL_AREA, TERRACES, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { formatClock } from './garden-world.js';
import { drawScissorsIcon, drawSunSeed } from './render-garden.js';

function roundedRect(ctx, x, y, w, h, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(radius, w / 2, h / 2));
}

export function hudButtons() {
  return [
    { id: 'pause', x: 1162, y: 16, w: 46, h: 40, label: '❚❚' },
    { id: 'mute', x: 1214, y: 16, w: 46, h: 40, label: '♪' },
  ];
}

export function overlayButtons(state) {
  if (state.mode === 'title') {
    const buttons = TERRACES.map((terrace, index) => ({
      id: 'level-' + index,
      x: 316 + index * 136, y: 512, w: 124, h: 62,
      label: 'Terrace ' + (index + 1),
      sub: terrace.cols + '×' + terrace.rows + ' · ' + terrace.seeds + ' seeds',
    }));
    buttons.push({ id: 'start', x: 490, y: 592, w: 300, h: 62, label: '▶  START GARDENING' });
    return buttons;
  }
  if (state.mode === 'paused') {
    return [
      { id: 'resume', x: 510, y: 408, w: 260, h: 56, label: '▶  RESUME' },
      { id: 'restart', x: 510, y: 476, w: 260, h: 50, label: '↻  RESTART TERRACE' },
      { id: 'title', x: 510, y: 538, w: 260, h: 50, label: 'TITLE SCREEN' },
    ];
  }
  if (state.mode === 'won') {
    return [
      { id: 'next', x: 470, y: 560, w: 340, h: 60, label: 'NEXT TERRACE  ▶' },
      { id: 'replay', x: 470, y: 632, w: 162, h: 48, label: '↻ REPLAY' },
      { id: 'title', x: 648, y: 632, w: 162, h: 48, label: 'TITLE' },
    ];
  }
  if (state.mode === 'champion') {
    return [
      { id: 'again', x: 470, y: 560, w: 340, h: 60, label: '▶  GARDEN AGAIN' },
      { id: 'title', x: 540, y: 632, w: 200, h: 48, label: 'TITLE' },
    ];
  }
  if (state.mode === 'lost') {
    return [
      { id: 'retry', x: 480, y: 520, w: 320, h: 62, label: '↻  TRY AGAIN' },
      { id: 'title', x: 540, y: 596, w: 200, h: 48, label: 'TITLE' },
    ];
  }
  return [];
}

function drawButton(ctx, button, options = {}) {
  ctx.save();
  ctx.shadowColor = 'rgba(38,70,20,0.35)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 3;
  roundedRect(ctx, button.x, button.y, button.w, button.h, 12);
  ctx.fillStyle = options.fill || (options.primary ? '#e85d04' : '#fff8e6');
  ctx.fill();
  ctx.restore();
  roundedRect(ctx, button.x, button.y, button.w, button.h, 12);
  ctx.strokeStyle = options.selected ? '#e85d04' : '#2e7d3b';
  ctx.lineWidth = options.selected ? 4 : 2.4;
  ctx.stroke();
  ctx.fillStyle = options.primary ? '#ffffff' : '#274018';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (button.sub) {
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.fillText(button.label, button.x + button.w / 2, button.y + 20);
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillStyle = '#5a6b4a';
    ctx.fillText(button.sub, button.x + button.w / 2, button.y + 42);
  } else {
    ctx.font = '900 ' + (button.h >= 56 ? 23 : 18) + 'px system-ui, sans-serif';
    ctx.fillText(button.label, button.x + button.w / 2, button.y + button.h / 2 + 1);
  }
}

export function drawHud(ctx, state, ui, now) {
  const palette = state.terrace.palette;
  ctx.save();
  roundedRect(ctx, 12, 8, VIEW_WIDTH - 24, 60, 16);
  ctx.fillStyle = 'rgba(255,248,230,0.96)';
  ctx.fill();
  ctx.strokeStyle = palette.hedgeDark;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#1f5c2a';
  ctx.font = '900 25px system-ui, sans-serif';
  ctx.fillText('SUNPETAL MAZE', 80, 28);
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = '#5a6b4a';
  ctx.fillText(state.terrace.name, 81, 52);

  const stats = [
    { label: 'TIME', value: formatClock(state.timeLeft), x: 430, danger: state.timeLeft < 20 && state.mode === 'playing' },
    { label: 'STEPS', value: String(state.steps), x: 700 },
    { label: 'SCORE', value: String(state.score), x: 820 },
  ];
  for (const stat of stats) {
    ctx.textAlign = 'center';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillStyle = '#5a6b4a';
    ctx.fillText(stat.label, stat.x, 22);
    ctx.font = '900 32px system-ui, sans-serif';
    ctx.fillStyle = stat.danger && Math.floor(now * 3) % 2 === 0 ? '#d00000' : '#274018';
    ctx.fillText(stat.value, stat.x, 49);
  }

  // Seeds: one sun icon per seed, dim until gathered, plus the count.
  ctx.textAlign = 'center';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillStyle = '#5a6b4a';
  ctx.fillText('SUN SEEDS', 565, 22);
  const seedSpread = Math.min(30, 130 / Math.max(1, state.seeds.length));
  state.seeds.forEach((seedCell, index) => {
    const iconX = 565 + (index - (state.seeds.length - 1) / 2) * seedSpread - 16;
    ctx.save();
    if (!seedCell.taken) ctx.globalAlpha = 0.28;
    drawSunSeed(ctx, { x: iconX, y: 47 }, 30, now, index * 1.7);
    ctx.restore();
  });
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.fillStyle = '#274018';
  ctx.textAlign = 'left';
  ctx.fillText(state.seedsTaken + '/' + state.seeds.length, 565 + (state.seeds.length * seedSpread) / 2 - 8, 49);

  // Shears in hand.
  ctx.textAlign = 'center';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillStyle = '#5a6b4a';
  ctx.fillText('SHEARS', 985, 22);
  ctx.save();
  ctx.translate(962, 45);
  drawScissorsIcon(ctx, 34);
  ctx.restore();
  ctx.font = '900 28px system-ui, sans-serif';
  ctx.fillStyle = state.shears > 0 ? '#274018' : '#b08945';
  ctx.fillText('×' + state.shears, 1006, 49);
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillStyle = '#5a6b4a';
  ctx.fillText('Space cuts hedge', 1078, 38);
  ctx.fillText('ahead of you', 1078, 55);

  for (const button of hudButtons()) {
    const label = button.id === 'mute' ? (ui.muted ? '♪̸' : '♪') : button.label;
    drawButton(ctx, { ...button, label });
  }
  ctx.restore();
}

export function drawGardenPanel(ctx, state, now) {
  const palette = state.terrace.palette;
  const { x, y, w, h } = PANEL_AREA;
  ctx.save();
  roundedRect(ctx, x, y, w, h, 16);
  ctx.fillStyle = 'rgba(255,248,230,0.96)';
  ctx.fill();
  ctx.strokeStyle = palette.hedgeDark;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#1f5c2a';
  ctx.font = '900 23px system-ui, sans-serif';
  ctx.fillText('GARDEN MAP', x + w / 2, y + 26);
  const exploredPercent = Math.round((state.explored.size / (state.maze.cols * state.maze.rows)) * 100);
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillStyle = '#5a6b4a';
  ctx.fillText(exploredPercent + '% explored · gold trail = your path', x + w / 2, y + 50);

  const mapY = drawMinimap(ctx, state, x + 16, y + 64, w - 32, now);

  // Gate status pill: the one fact the whole run hangs on.
  const pillY = mapY + 12;
  roundedRect(ctx, x + 16, pillY, w - 32, 44, 12);
  ctx.fillStyle = state.gateOpen ? '#e85d04' : '#6b4f1d';
  ctx.fill();
  ctx.strokeStyle = GOLD_BRIGHT;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 17px system-ui, sans-serif';
  const seedsLeft = state.seeds.length - state.seedsTaken;
  ctx.fillText(
    state.gateOpen ? '★ EXIT GATE OPEN — RUN!' : 'EXIT LOCKED · ' + seedsLeft + ' seed' + (seedsLeft === 1 ? '' : 's') + ' left',
    x + w / 2, pillY + 23,
  );

  drawLegend(ctx, state, x + 22, pillY + 68, now);
  drawControlsCard(ctx, state, x + 16, y + h - 128, w - 32);
  ctx.restore();
}

function drawMinimap(ctx, state, x, y, maxWidth, now) {
  const cell = Math.min(maxWidth / state.maze.cols, 252 / state.maze.rows);
  const mapW = cell * state.maze.cols;
  const mapH = cell * state.maze.rows;
  const mapX = x + (maxWidth - mapW) / 2;
  roundedRect(ctx, mapX - 5, y - 5, mapW + 10, mapH + 10, 10);
  ctx.fillStyle = '#1f5c2a';
  ctx.fill();
  for (let cy = 0; cy < state.maze.rows; cy++) {
    for (let cx = 0; cx < state.maze.cols; cx++) {
      const explored = state.explored.has(cx + ',' + cy);
      ctx.fillStyle = explored ? '#f7ecd2' : '#2e6b38';
      ctx.fillRect(mapX + cx * cell + 0.5, y + cy * cell + 0.5, cell - 1, cell - 1);
    }
  }
  // Golden trail of everywhere the gardener has actually walked.
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = Math.max(2, cell * 0.34);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  state.trail.forEach((trailCell, index) => {
    const px = mapX + (trailCell.x + 0.5) * cell;
    const py = y + (trailCell.y + 0.5) * cell;
    if (index === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();
  // Seeds the map has revealed, the gate, bees in explored ground, the gardener.
  for (const seedCell of state.seeds) {
    if (seedCell.taken || !state.explored.has(seedCell.x + ',' + seedCell.y)) continue;
    ctx.fillStyle = AMBER;
    ctx.beginPath();
    ctx.arc(mapX + (seedCell.x + 0.5) * cell, y + (seedCell.y + 0.5) * cell, Math.max(3, cell * 0.3), 0, Math.PI * 2);
    ctx.fill();
  }
  const exitX = mapX + (state.maze.exit.x + 0.5) * cell;
  const exitY = y + (state.maze.exit.y + 0.5) * cell;
  ctx.fillStyle = state.gateOpen && Math.floor(now * 3) % 2 === 0 ? '#e85d04' : GOLD;
  ctx.fillRect(exitX - cell * 0.58, exitY - cell * 0.58, cell * 1.16, cell * 1.16);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.strokeRect(exitX - cell * 0.58, exitY - cell * 0.58, cell * 1.16, cell * 1.16);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 ' + Math.max(11, cell * 0.85) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('E', exitX, exitY + 1);
  for (const bee of state.bees) {
    if (!state.explored.has(bee.cell.x + ',' + bee.cell.y)) continue;
    ctx.fillStyle = GOLD_BRIGHT;
    ctx.strokeStyle = '#212529';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(mapX + (bee.px + 0.5) * cell, y + (bee.py + 0.5) * cell, Math.max(3, cell * 0.28), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  const playerX = mapX + (state.player.px + 0.5) * cell;
  const playerY = y + (state.player.py + 0.5) * cell;
  ctx.fillStyle = '#1d7874';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(playerX, playerY, Math.max(5.5, cell * 0.52), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  return y + mapH + 5;
}

function drawLegend(ctx, state, x, y, now) {
  const rows = [
    { draw: (cx, cy) => drawSunSeed(ctx, { x: cx, y: cy }, 30, now, 2), text: 'Sun Seed — collect them ALL' },
    { draw: (cx, cy) => {
        ctx.fillStyle = GOLD;
        ctx.fillRect(cx - 11, cy - 11, 22, 22);
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 15px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('E', cx, cy + 1);
      }, text: 'Golden EXIT gate' },
    { draw: (cx, cy) => {
        ctx.fillStyle = GOLD_BRIGHT;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 13, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#212529';
        ctx.fillRect(cx - 3, cy - 10, 5, 20);
        ctx.fillRect(cx + 5, cy - 9, 4, 18);
      }, text: 'Bee patrol — sting costs 6s' },
    { draw: (cx, cy) => {
        ctx.fillStyle = '#5b3a1e';
        roundedRect(ctx, cx - 5, cy - 13, 10, 26, 4);
        ctx.fill();
        ctx.fillStyle = '#7fb069';
        ctx.beginPath();
        ctx.ellipse(cx - 9, cy - 5, 7, 4, -0.6, 0, Math.PI * 2);
        ctx.ellipse(cx + 9, cy + 5, 7, 4, -0.6, 0, Math.PI * 2);
        ctx.fill();
      }, text: 'Vine door — blinks, then flips' },
    { draw: (cx, cy) => { ctx.save(); ctx.translate(cx, cy); drawScissorsIcon(ctx, 30); ctx.restore(); },
      text: 'Shears — Space cuts a hedge' },
    { draw: (cx, cy) => {
        ctx.fillStyle = AMBER;
        ctx.beginPath();
        ctx.moveTo(cx + 13, cy);
        ctx.lineTo(cx - 9, cy - 9);
        ctx.lineTo(cx - 3, cy);
        ctx.lineTo(cx - 9, cy + 9);
        ctx.closePath();
        ctx.fill();
      }, text: 'Compass flower — next seed' },
  ];
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '700 16px system-ui, sans-serif';
  rows.forEach((row, index) => {
    const rowY = y + index * 31;
    row.draw(x + 14, rowY);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillStyle = '#274018';
    ctx.fillText(row.text, x + 40, rowY + 1);
  });
}

function drawControlsCard(ctx, state, x, y, w) {
  roundedRect(ctx, x, y, w, 112, 12);
  ctx.fillStyle = '#eaf7d8';
  ctx.fill();
  ctx.strokeStyle = '#57b368';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#1f5c2a';
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.fillText('HOW TO PLAY', x + 14, y + 18);
  ctx.font = '600 14.5px system-ui, sans-serif';
  ctx.fillStyle = '#274018';
  const lines = [
    'WASD / arrows — walk the corridors',
    'Click a corridor — stroll there',
    'Space / E — cut hedge · P pause',
    'R restart · M mute · par ' + state.parSteps + ' steps',
  ];
  lines.forEach((line, index) => ctx.fillText(line, x + 14, y + 42 + index * 18));
}

export function drawOverlay(ctx, state, ui, now) {
  if (state.mode === 'playing') return;
  ctx.save();
  ctx.fillStyle = state.mode === 'title' ? 'rgba(24,52,26,0.55)' : 'rgba(24,52,26,0.62)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  if (state.mode === 'title') drawTitleCard(ctx, state, ui, now);
  else if (state.mode === 'paused') drawPausedCard(ctx, state);
  else if (state.mode === 'won' || state.mode === 'champion') drawWinCard(ctx, state, now);
  else if (state.mode === 'lost') drawLostCard(ctx, state);
  ctx.restore();
}

function drawCard(ctx, x, y, w, h) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 10;
  roundedRect(ctx, x, y, w, h, 24);
  ctx.fillStyle = '#fff8e6';
  ctx.fill();
  ctx.restore();
  roundedRect(ctx, x, y, w, h, 24);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 4;
  ctx.stroke();
}

function drawTitleCard(ctx, state, ui, now) {
  drawCard(ctx, 270, 96, 740, 588);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  drawSunSeed(ctx, { x: 640, y: 158 }, 74, now, 0);
  ctx.fillStyle = '#e85d04';
  ctx.font = '900 76px system-ui, sans-serif';
  ctx.fillText('SUNPETAL', 640, 238);
  ctx.fillStyle = '#1f5c2a';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText('M A Z E', 640, 302);
  ctx.font = 'italic 700 21px Georgia, serif';
  ctx.fillStyle = '#5a6b4a';
  ctx.fillText('— The Shifting Garden —', 640, 344);
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillStyle = '#274018';
  ctx.fillText('Gather every Sun Seed hidden in the dead ends to unlock', 640, 384);
  ctx.fillText('the golden EXIT — before the clock runs out!', 640, 410);
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillStyle = '#8a5a2b';
  ctx.fillText('🐝 Bees sting 6 seconds · 🌿 Vine doors shift the routes · ✂ Shears cut new shortcuts', 640, 448);
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillStyle = '#5a6b4a';
  ctx.fillText('Choose a terrace — each is bigger, busier, and lit by a different hour:', 640, 486);
  for (const button of overlayButtons(state)) {
    if (button.id === 'start') drawButton(ctx, button, { primary: true });
    else drawButton(ctx, button, { selected: ui.selectedLevel === Number(button.id.split('-')[1]) });
  }
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillStyle = '#5a6b4a';
  ctx.fillText('WASD / arrows or click to walk · Space cuts a hedge · P pause · M mute', 640, 676 - 8);
}

function drawPausedCard(ctx, state) {
  drawCard(ctx, 440, 250, 400, 350);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#1f5c2a';
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.fillText('PAUSED', 640, 316);
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillStyle = '#5a6b4a';
  ctx.fillText(state.terrace.name + ' · ' + formatClock(state.timeLeft) + ' left', 640, 360);
  for (const button of overlayButtons(state)) {
    drawButton(ctx, button, { primary: button.id === 'resume' });
  }
}

function drawWinCard(ctx, state, now) {
  const champion = state.mode === 'champion';
  drawCard(ctx, 390, 130, 500, 566);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#e85d04';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText(champion ? '★ GARDEN CHAMPION ★' : 'TERRACE CLEAR!', 640, 186);
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillStyle = '#5a6b4a';
  ctx.fillText(state.terrace.name, 640, 224);
  // Grade medallion.
  const pulse = 1 + Math.sin(now * 3) * 0.04;
  ctx.save();
  ctx.translate(640, 316);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.arc(0, 0, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e85d04';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 72px system-ui, sans-serif';
  ctx.fillText(state.grade, 0, 4);
  ctx.restore();
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillStyle = '#5a6b4a';
  ctx.fillText('GRADE', 640, 392);
  const rows = [
    ['Final score', String(state.finalScore)],
    ['Time to spare', formatClock(state.timeLeft) + '  (+' + Math.round(state.timeLeft) * 10 + ')'],
    ['Steps taken', state.steps + '  (par ' + state.parSteps + ')'],
    ['Bee stings', String(state.stings)],
  ];
  ctx.font = '700 20px system-ui, sans-serif';
  rows.forEach(([label, value], index) => {
    const rowY = 432 + index * 32;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#5a6b4a';
    ctx.fillText(label, 480, rowY);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#274018';
    ctx.fillText(value, 800, rowY);
  });
  for (const button of overlayButtons(state)) {
    drawButton(ctx, button, { primary: button.id === 'next' || button.id === 'again' });
  }
}

function drawLostCard(ctx, state) {
  drawCard(ctx, 420, 210, 440, 448);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#d00000';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText("TIME'S UP!", 640, 286);
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillStyle = '#274018';
  ctx.fillText('The sun set on ' + state.terrace.name + '.', 640, 340);
  ctx.fillText('You gathered ' + state.seedsTaken + ' of ' + state.seeds.length + ' Sun Seeds', 640, 374);
  ctx.fillText('in ' + state.steps + ' steps (par ' + state.parSteps + ').', 640, 404);
  ctx.font = 'italic 700 18px Georgia, serif';
  ctx.fillStyle = '#5a6b4a';
  ctx.fillText('Follow the compass flower — it knows the way.', 640, 448);
  for (const button of overlayButtons(state)) {
    drawButton(ctx, button, { primary: button.id === 'retry' });
  }
}
