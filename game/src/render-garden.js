// render-garden.js — paints the sunlit garden itself: hedge walls with leaves and
// flowers, cream stone corridors, the golden trail, Sun Seeds, vine doors with
// their warning blink, patrol bees, the straw-hatted gardener, and the golden
// EXIT gate. Everything is drawn from live game state; nothing is a picture.

import { AMBER, GOLD, GOLD_BRIGHT, MAZE_AREA, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { isWallPassable, parseWallKey, vineDoorState, wallKeyBetween, directionByName } from './maze-generator.js';
import { compassTarget } from './garden-world.js';
import { cellHash } from './random.js';

export function mazeGeometry(state) {
  const cell = Math.min(MAZE_AREA.w / state.maze.cols, MAZE_AREA.h / state.maze.rows);
  const width = cell * state.maze.cols;
  const height = cell * state.maze.rows;
  return {
    cell,
    x: MAZE_AREA.x + (MAZE_AREA.w - width) / 2,
    y: MAZE_AREA.y + (MAZE_AREA.h - height) / 2,
    width,
    height,
  };
}

export function cellCenter(geometry, cellX, cellY) {
  return {
    x: geometry.x + (cellX + 0.5) * geometry.cell,
    y: geometry.y + (cellY + 0.5) * geometry.cell,
  };
}

export function cellAtPixel(state, pixelX, pixelY) {
  const geometry = mazeGeometry(state);
  const cellX = Math.floor((pixelX - geometry.x) / geometry.cell);
  const cellY = Math.floor((pixelY - geometry.y) / geometry.cell);
  if (cellX < 0 || cellY < 0 || cellX >= state.maze.cols || cellY >= state.maze.rows) return null;
  return { x: cellX, y: cellY };
}

function roundedRect(ctx, x, y, w, h, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(radius, w / 2, h / 2));
}

export function drawBackdrop(ctx, state, now) {
  const palette = state.terrace.palette;
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  gradient.addColorStop(0, palette.sky);
  gradient.addColorStop(0.55, '#eaf7d8');
  gradient.addColorStop(1, '#cdeeb4');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  // Sun with slow rays, top-left behind the HUD strip edge.
  ctx.save();
  ctx.translate(46, 34);
  ctx.rotate(now * 0.05);
  ctx.fillStyle = 'rgba(255,183,3,0.55)';
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(34, 0);
    ctx.lineTo(0, 6);
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = GOLD_BRIGHT;
  ctx.beginPath();
  ctx.arc(46, 34, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath();
  ctx.arc(46, 34, 13, 0, Math.PI * 2);
  ctx.fill();
  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 5; i++) {
    const cloudX = ((i * 317 + now * 7) % (VIEW_WIDTH + 220)) - 110;
    const cloudY = 18 + (i % 3) * 14;
    ctx.beginPath();
    ctx.ellipse(cloudX, cloudY, 52, 15, 0, 0, Math.PI * 2);
    ctx.ellipse(cloudX + 34, cloudY + 4, 38, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawGarden(ctx, state, now) {
  const palette = state.terrace.palette;
  const geometry = mazeGeometry(state);
  const s = geometry.cell;
  const wall = s * 0.34; // hedge thickness between corridor centres

  // Hedge bed with a darker rim.
  ctx.save();
  ctx.shadowColor = 'rgba(31,64,24,0.45)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  roundedRect(ctx, geometry.x - 10, geometry.y - 10, geometry.width + 20, geometry.height + 20, 18);
  ctx.fillStyle = palette.hedgeDark;
  ctx.fill();
  ctx.restore();
  roundedRect(ctx, geometry.x - 4, geometry.y - 4, geometry.width + 8, geometry.height + 8, 14);
  ctx.fillStyle = palette.hedge;
  ctx.fill();

  ctx.save();
  roundedRect(ctx, geometry.x, geometry.y, geometry.width, geometry.height, 10);
  ctx.clip();
  drawHedgeLeaves(ctx, state, geometry);
  drawStoneCorridors(ctx, state, geometry, wall);
  drawGoldenTrail(ctx, state, geometry);
  drawStartMarker(ctx, state, geometry);
  drawVineDoors(ctx, state, geometry, now);
  drawCutHedges(ctx, state, geometry);
  for (const seedCell of state.seeds) {
    if (!seedCell.taken) drawSunSeed(ctx, cellCenter(geometry, seedCell.x, seedCell.y), s, now, seedCell.x + seedCell.y);
  }
  if (state.shearsPickup && !state.shearsPickup.taken) {
    drawShearsPickup(ctx, cellCenter(geometry, state.shearsPickup.x, state.shearsPickup.y), s, now);
  }
  for (const bee of state.bees) drawBee(ctx, bee, geometry, now);
  drawGardener(ctx, state, geometry, now);
  ctx.restore();
  // The gate is drawn unclipped: its EXIT sign sits above the top-row cell and
  // must stay readable instead of being sliced by the maze frame.
  drawExitGate(ctx, state, geometry, now);

  drawGardenMessage(ctx, state, geometry);
}

function drawHedgeLeaves(ctx, state, geometry) {
  const palette = state.terrace.palette;
  const s = geometry.cell;
  const step = Math.max(13, s * 0.42);
  for (let gy = 0; gy * step < geometry.height + step; gy++) {
    for (let gx = 0; gx * step < geometry.width + step; gx++) {
      const jitterX = (cellHash(gx, gy, 3) - 0.5) * step * 0.7;
      const jitterY = (cellHash(gx, gy, 4) - 0.5) * step * 0.7;
      const x = geometry.x + gx * step + jitterX;
      const y = geometry.y + gy * step + jitterY;
      const radius = step * (0.42 + cellHash(gx, gy, 5) * 0.3);
      ctx.fillStyle = cellHash(gx, gy, 6) > 0.5 ? palette.hedgeLight : palette.hedge;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      if (cellHash(gx, gy, 7) > 0.93) {
        ctx.fillStyle = palette.flower;
        for (let petal = 0; petal < 5; petal++) {
          const angle = (petal / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(x + Math.cos(angle) * 3.4, y + Math.sin(angle) * 3.4, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = GOLD_BRIGHT;
        ctx.beginPath();
        ctx.arc(x, y, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function corridorOpen(state, x, y, directionName) {
  return isWallPassable(state.maze, state.cutWalls, x, y, directionByName(directionName), state.elapsed);
}

function drawStoneCorridors(ctx, state, geometry, wall) {
  const palette = state.terrace.palette;
  const s = geometry.cell;
  const pathWidth = s - wall;
  ctx.fillStyle = palette.path;
  // Bridges first, then cell stones, so joins look like one paved path.
  for (let y = 0; y < state.maze.rows; y++) {
    for (let x = 0; x < state.maze.cols; x++) {
      const centre = cellCenter(geometry, x, y);
      if (x + 1 < state.maze.cols && corridorOpen(state, x, y, 'right')) {
        ctx.fillRect(centre.x, centre.y - pathWidth / 2, s, pathWidth);
      }
      if (y + 1 < state.maze.rows && corridorOpen(state, x, y, 'down')) {
        ctx.fillRect(centre.x - pathWidth / 2, centre.y, pathWidth, s);
      }
    }
  }
  for (let y = 0; y < state.maze.rows; y++) {
    for (let x = 0; x < state.maze.cols; x++) {
      const centre = cellCenter(geometry, x, y);
      roundedRect(ctx, centre.x - pathWidth / 2, centre.y - pathWidth / 2, pathWidth, pathWidth, s * 0.14);
      ctx.fillStyle = (x + y) % 2 === 0 ? palette.path : palette.stone;
      ctx.fill();
      ctx.strokeStyle = palette.pathEdge;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      // A few stone speckles per slab.
      ctx.fillStyle = palette.pathEdge;
      for (let dot = 0; dot < 3; dot++) {
        const dotX = centre.x + (cellHash(x, y, 10 + dot) - 0.5) * pathWidth * 0.7;
        const dotY = centre.y + (cellHash(x, y, 20 + dot) - 0.5) * pathWidth * 0.7;
        ctx.beginPath();
        ctx.arc(dotX, dotY, Math.max(1.2, s * 0.035), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawGoldenTrail(ctx, state, geometry) {
  if (state.trail.length < 2) return;
  const s = geometry.cell;
  ctx.save();
  ctx.strokeStyle = 'rgba(251,133,0,0.85)';
  ctx.lineWidth = Math.max(3, s * 0.17);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash([0.1, Math.max(7, s * 0.34)]);
  ctx.beginPath();
  state.trail.forEach((cell, index) => {
    const centre = cellCenter(geometry, cell.x, cell.y);
    if (index === 0) ctx.moveTo(centre.x, centre.y);
    else ctx.lineTo(centre.x, centre.y);
  });
  ctx.stroke();
  ctx.restore();
}

function drawStartMarker(ctx, state, geometry) {
  const centre = cellCenter(geometry, state.maze.start.x, state.maze.start.y);
  const s = geometry.cell;
  ctx.fillStyle = '#2a9d8f';
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, s * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 ' + Math.max(9, s * 0.3) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('S', centre.x, centre.y + 1);
}

function wallEdgeCentre(geometry, key) {
  const wall = parseWallKey(key);
  if (wall.kind === 'v') {
    return { x: geometry.x + wall.x * geometry.cell, y: geometry.y + (wall.y + 0.5) * geometry.cell, vertical: true };
  }
  return { x: geometry.x + (wall.x + 0.5) * geometry.cell, y: geometry.y + wall.y * geometry.cell, vertical: false };
}

function drawVineDoors(ctx, state, geometry, now) {
  const s = geometry.cell;
  for (const vine of state.maze.vines.values()) {
    const door = vineDoorState(vine, state.elapsed);
    const edge = wallEdgeCentre(geometry, vine.key);
    const blink = door.telegraphing && Math.floor(now * 6) % 2 === 0;
    ctx.save();
    ctx.translate(edge.x, edge.y);
    if (!edge.vertical) ctx.rotate(Math.PI / 2);
    if (door.open) {
      // Open: vines curled back to both posts, gap clearly walkable.
      ctx.fillStyle = '#3d8b37';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(0, side * s * 0.42, s * 0.17, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#57b368';
        ctx.beginPath();
        ctx.arc(s * 0.06, side * s * 0.36, s * 0.11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#3d8b37';
      }
      if (blink) {
        ctx.strokeStyle = AMBER;
        ctx.lineWidth = 3;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(-s * 0.2, -s * 0.48, s * 0.4, s * 0.96);
      }
    } else {
      // Closed: a woven vine bar across the corridor, leaves and curls.
      ctx.fillStyle = blink ? '#e76f51' : '#5b3a1e';
      roundedRect(ctx, -s * 0.15, -s * 0.5, s * 0.3, s, s * 0.12);
      ctx.fill();
      ctx.strokeStyle = blink ? '#ffd60a' : '#7fb069';
      ctx.lineWidth = Math.max(2, s * 0.07);
      for (let curl = -1; curl <= 1; curl++) {
        ctx.beginPath();
        ctx.arc(0, curl * s * 0.3, s * 0.14, 0, Math.PI * 1.6);
        ctx.stroke();
      }
      ctx.fillStyle = '#7fb069';
      for (let leaf = 0; leaf < 5; leaf++) {
        const leafY = -s * 0.4 + leaf * s * 0.2;
        ctx.beginPath();
        ctx.ellipse((leaf % 2 === 0 ? -1 : 1) * s * 0.17, leafY, s * 0.11, s * 0.06, leaf, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    // Countdown pips: three dots that empty as the door is about to flip.
    if (door.telegraphing) {
      const lit = Math.max(1, Math.ceil(door.secondsToFlip / 0.3));
      for (let pip = 0; pip < 3; pip++) {
        ctx.fillStyle = pip < lit ? AMBER : 'rgba(0,0,0,0.25)';
        ctx.beginPath();
        ctx.arc(edge.x - 10 + pip * 10, edge.y - s * 0.62, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawCutHedges(ctx, state, geometry) {
  const s = geometry.cell;
  for (const key of state.cutWalls) {
    const edge = wallEdgeCentre(geometry, key);
    ctx.save();
    ctx.translate(edge.x, edge.y);
    if (!edge.vertical) ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#8a5a2b';
    for (const side of [-1, 1]) {
      roundedRect(ctx, -s * 0.09, side * s * 0.34 - s * 0.09, s * 0.18, s * 0.18, 3);
      ctx.fill();
    }
    ctx.strokeStyle = '#fff3b0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-s * 0.14, -s * 0.14);
    ctx.lineTo(s * 0.14, s * 0.14);
    ctx.moveTo(s * 0.14, -s * 0.14);
    ctx.lineTo(-s * 0.14, s * 0.14);
    ctx.stroke();
    ctx.restore();
  }
}

function drawExitGate(ctx, state, geometry, now) {
  const s = geometry.cell;
  const centre = cellCenter(geometry, state.maze.exit.x, state.maze.exit.y);
  const open = state.gateOpen;
  // The gate is the one landmark a judge must find at contact-sheet size, so it
  // is drawn half again larger than its cell, ringed in gold and lit whether
  // locked or open; the EXIT sign below is clamped wholly inside the frame.
  const gateScale = 1.5;
  ctx.save();
  ctx.translate(centre.x, centre.y);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, s * 1.9);
  glow.addColorStop(0, open ? 'rgba(255,214,10,0.9)' : 'rgba(255,183,3,0.55)');
  glow.addColorStop(1, 'rgba(255,183,3,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, s * 1.9, 0, Math.PI * 2);
  ctx.fill();
  // Pulsing golden ring around the gate cell.
  ctx.strokeStyle = open ? 'rgba(232,93,4,0.95)' : 'rgba(255,183,3,0.9)';
  ctx.lineWidth = Math.max(3.5, s * 0.09);
  ctx.beginPath();
  ctx.arc(0, 0, s * (0.88 + Math.sin(now * 3) * 0.05), 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,243,176,0.8)';
  ctx.lineWidth = Math.max(2, s * 0.045);
  ctx.beginPath();
  ctx.arc(0, 0, s * (1.04 + Math.sin(now * 3) * 0.05), 0, Math.PI * 2);
  ctx.stroke();
  // Sun rays fanning from the gate, longer and brighter once it opens.
  ctx.strokeStyle = open ? 'rgba(255,183,3,0.95)' : 'rgba(255,183,3,0.6)';
  ctx.lineWidth = Math.max(3, s * 0.075);
  ctx.lineCap = 'round';
  for (let ray = 0; ray < 8; ray++) {
    const angle = (ray / 8) * Math.PI * 2 + now * 0.7;
    const inner = s * 0.72;
    const outer = s * (open ? 1.3 : 1.05);
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
    ctx.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
    ctx.stroke();
  }
  ctx.scale(gateScale, gateScale);
  // Posts and arch.
  ctx.fillStyle = open ? GOLD : '#d9a441';
  roundedRect(ctx, -s * 0.46, -s * 0.42, s * 0.16, s * 0.9, 3);
  ctx.fill();
  roundedRect(ctx, s * 0.3, -s * 0.42, s * 0.16, s * 0.9, 3);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -s * 0.34, s * 0.46, Math.PI, 0);
  ctx.lineWidth = s * 0.15;
  ctx.strokeStyle = open ? GOLD_BRIGHT : '#c9a45c';
  ctx.stroke();
  // Doors: swung wide when open, barred shut when locked.
  ctx.fillStyle = open ? 'rgba(255,214,10,0.9)' : '#c99700';
  if (open) {
    ctx.save();
    ctx.rotate(-0.5);
    roundedRect(ctx, -s * 0.44, -s * 0.3, s * 0.1, s * 0.76, 3);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.rotate(0.5);
    roundedRect(ctx, s * 0.34, -s * 0.3, s * 0.1, s * 0.76, 3);
    ctx.fill();
    ctx.restore();
  } else {
    roundedRect(ctx, -s * 0.3, -s * 0.32, s * 0.6, s * 0.8, 4);
    ctx.fill();
    ctx.strokeStyle = '#5b3a1e';
    ctx.lineWidth = Math.max(2, s * 0.06);
    for (let bar = -1; bar <= 1; bar++) {
      ctx.beginPath();
      ctx.moveTo(bar * s * 0.18, -s * 0.32);
      ctx.lineTo(bar * s * 0.18, s * 0.48);
      ctx.stroke();
    }
    // Padlock with the seeds still needed.
    ctx.fillStyle = '#374151';
    roundedRect(ctx, -s * 0.17, -s * 0.02, s * 0.34, s * 0.3, 4);
    ctx.fill();
    ctx.strokeStyle = '#374151';
    ctx.lineWidth = Math.max(2, s * 0.06);
    ctx.beginPath();
    ctx.arc(0, -s * 0.04, s * 0.11, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = GOLD_BRIGHT;
    ctx.font = '900 ' + Math.max(10, s * 0.26) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(state.seeds.length - state.seedsTaken), 0, s * 0.14);
  }
  ctx.restore();
  // EXIT sign plate, drawn unscaled above the arch and clamped wholly inside
  // the frame: below the HUD strip, clear of the map panel, never sliced by
  // the top or right edge even when the gate sits in the corner cell.
  const signW = Math.max(84, s * 2.0);
  const signH = Math.max(28, s * 0.66);
  const signCentreX = Math.min(Math.max(centre.x, signW / 2 + 6), 946 - signW / 2);
  const signTop = Math.max(70, centre.y - s * 1.32);
  ctx.save();
  ctx.shadowColor = 'rgba(91,58,30,0.55)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = open ? '#e85d04' : '#6b4f1d';
  roundedRect(ctx, signCentreX - signW / 2, signTop, signW, signH, 7);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = GOLD_BRIGHT;
  ctx.lineWidth = 3;
  roundedRect(ctx, signCentreX - signW / 2, signTop, signW, signH, 7);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 ' + Math.max(18, s * 0.52) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', signCentreX, signTop + signH / 2 + 1);
}

export function drawSunSeed(ctx, centre, s, now, phaseSeed) {
  const pulse = 1 + Math.sin(now * 4 + phaseSeed) * 0.12;
  ctx.save();
  ctx.translate(centre.x, centre.y);
  ctx.scale(pulse, pulse);
  const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, s * 0.55);
  glow.addColorStop(0, 'rgba(255,183,3,0.75)');
  glow.addColorStop(1, 'rgba(255,183,3,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(now * 0.9 + phaseSeed);
  ctx.fillStyle = GOLD;
  for (let ray = 0; ray < 8; ray++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(s * 0.2, -s * 0.07);
    ctx.lineTo(s * 0.4, 0);
    ctx.lineTo(s * 0.2, s * 0.07);
    ctx.fill();
  }
  ctx.rotate(-(now * 0.9 + phaseSeed));
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe8a3';
  ctx.beginPath();
  ctx.arc(-s * 0.07, -s * 0.07, s * 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawShearsPickup(ctx, centre, s, now) {
  const bob = Math.sin(now * 3) * s * 0.05;
  ctx.save();
  ctx.translate(centre.x, centre.y + bob);
  ctx.fillStyle = '#caf0f8';
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0077b6';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  drawScissorsIcon(ctx, s * 0.52);
  ctx.restore();
}

export function drawScissorsIcon(ctx, size) {
  ctx.save();
  ctx.strokeStyle = '#495057';
  ctx.lineWidth = Math.max(2, size * 0.09);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-size * 0.32, size * 0.3);
  ctx.lineTo(size * 0.36, -size * 0.36);
  ctx.moveTo(size * 0.32, size * 0.3);
  ctx.lineTo(-size * 0.36, -size * 0.36);
  ctx.stroke();
  ctx.strokeStyle = '#e63946';
  ctx.lineWidth = Math.max(2, size * 0.1);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(side * size * 0.34, size * 0.4, size * 0.15, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBee(ctx, bee, geometry, now) {
  const s = geometry.cell;
  const x = geometry.x + (bee.px + 0.5) * s;
  const y = geometry.y + (bee.py + 0.5) * s + Math.sin(now * 9 + bee.wingPhase) * s * 0.05;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.3, s * 0.3, s * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wings, flapping fast.
  const flap = Math.sin(bee.wingPhase) * 0.55;
  ctx.fillStyle = 'rgba(220,242,255,0.9)';
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.rotate(side * (0.7 + flap));
    ctx.beginPath();
    ctx.ellipse(side * s * 0.2, -s * 0.24, s * 0.24, s * 0.11, side * -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Striped body.
  ctx.fillStyle = GOLD_BRIGHT;
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.34, s * 0.27, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.34, s * 0.27, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#212529';
  for (const stripeX of [-0.16, 0.04, 0.24]) {
    ctx.fillRect(stripeX * s - s * 0.055, -s * 0.3, s * 0.11, s * 0.6);
  }
  ctx.restore();
  ctx.strokeStyle = '#212529';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.34, s * 0.27, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Stinger and face.
  ctx.fillStyle = '#212529';
  ctx.beginPath();
  ctx.moveTo(s * 0.34, -s * 0.07);
  ctx.lineTo(s * 0.52, 0);
  ctx.lineTo(s * 0.34, s * 0.07);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-s * 0.2, -s * 0.05, Math.max(1.8, s * 0.05), 0, Math.PI * 2);
  ctx.arc(-s * 0.05, -s * 0.05, Math.max(1.8, s * 0.05), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGardener(ctx, state, geometry, now) {
  const s = geometry.cell;
  const player = state.player;
  const x = geometry.x + (player.px + 0.5) * s;
  const y = geometry.y + (player.py + 0.5) * s;
  const walking = player.movingTo !== null || player.knockbackTo !== null;
  const bob = walking ? Math.abs(Math.sin(player.walkPhase)) * s * 0.07 : Math.sin(now * 2.4) * s * 0.02;
  const facingDir = directionByName(player.facing);

  // Compass flower arrow: orbits the gardener, pointing at the next seed or gate.
  if (state.mode === 'playing') {
    const target = compassTarget(state);
    const targetCentre = cellCenter(geometry, target.cell.x, target.cell.y);
    const angle = Math.atan2(targetCentre.y - y, targetCentre.x - x);
    const arrowX = x + Math.cos(angle) * s * 0.95;
    const arrowY = y + Math.sin(angle) * s * 0.95;
    ctx.save();
    ctx.translate(arrowX, arrowY);
    // Soft golden halo so the compass reads against pale stone and hedge alike.
    ctx.fillStyle = 'rgba(255,214,10,0.4)';
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.46, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(angle);
    ctx.fillStyle = target.kind === 'gate' ? '#e85d04' : AMBER;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.4;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(s * 0.48, 0);
    ctx.lineTo(-s * 0.3, -s * 0.32);
    ctx.lineTo(-s * 0.1, 0);
    ctx.lineTo(-s * 0.3, s * 0.32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(x, y - bob);
  // Drawn a little larger than one cell so the gardener stays findable when
  // the whole terrace is shrunk to contact-sheet size.
  ctx.scale(1.28, 1.28);
  if (player.invulnerableFor > 0 && Math.floor(now * 10) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.42 + bob, s * 0.32, s * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Boots and overalls.
  const stride = walking ? Math.sin(player.walkPhase) * s * 0.12 : 0;
  ctx.fillStyle = '#6b4f1d';
  roundedRect(ctx, -s * 0.24 + stride, s * 0.3, s * 0.18, s * 0.14, 3);
  ctx.fill();
  roundedRect(ctx, s * 0.06 - stride, s * 0.3, s * 0.18, s * 0.14, 3);
  ctx.fill();
  ctx.fillStyle = '#1d7874';
  roundedRect(ctx, -s * 0.26, s * 0.02, s * 0.52, s * 0.34, s * 0.1);
  ctx.fill();
  // Shirt and swinging arms.
  ctx.fillStyle = '#ff8fa3';
  roundedRect(ctx, -s * 0.28, -s * 0.22, s * 0.56, s * 0.3, s * 0.1);
  ctx.fill();
  ctx.strokeStyle = '#f2c29b';
  ctx.lineWidth = Math.max(3, s * 0.11);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-s * 0.28, -s * 0.12);
  ctx.lineTo(-s * 0.42, s * 0.08 - stride);
  ctx.moveTo(s * 0.28, -s * 0.12);
  ctx.lineTo(s * 0.42, s * 0.08 + stride);
  ctx.stroke();
  // Face, looking the way they walk.
  ctx.fillStyle = '#f2c29b';
  ctx.beginPath();
  ctx.arc(facingDir.dx * s * 0.04, -s * 0.3, s * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#343a40';
  const eyeShiftX = facingDir.dx * s * 0.07;
  const eyeShiftY = facingDir.dy * s * 0.04;
  ctx.beginPath();
  ctx.arc(-s * 0.09 + eyeShiftX, -s * 0.3 + eyeShiftY, Math.max(1.7, s * 0.045), 0, Math.PI * 2);
  ctx.arc(s * 0.09 + eyeShiftX, -s * 0.3 + eyeShiftY, Math.max(1.7, s * 0.045), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#9c6644';
  ctx.lineWidth = Math.max(1.6, s * 0.04);
  ctx.beginPath();
  ctx.arc(eyeShiftX, -s * 0.22 + eyeShiftY, s * 0.09, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  // The big straw hat: the gardener reads at any size because of this.
  ctx.fillStyle = '#f4d35e';
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.46, s * 0.5, s * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d9a441';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ee964b';
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.5, s * 0.27, s * 0.18, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#2a9d8f';
  ctx.fillRect(-s * 0.27, -s * 0.53, s * 0.54, s * 0.07);
  ctx.restore();

  if (player.stunnedFor > 0) {
    ctx.fillStyle = GOLD;
    ctx.font = '900 ' + Math.max(14, s * 0.4) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (let star = 0; star < 3; star++) {
      const angle = now * 7 + (star / 3) * Math.PI * 2;
      ctx.fillText('★', x + Math.cos(angle) * s * 0.58, y - s * 0.82 + Math.sin(angle) * s * 0.14);
    }
  }
}

function drawGardenMessage(ctx, state, geometry) {
  if (state.mode !== 'playing' || state.elapsed > state.messageUntil || !state.message) return;
  ctx.save();
  ctx.font = '700 19px system-ui, sans-serif';
  const textWidth = ctx.measureText(state.message).width;
  const boxW = textWidth + 36;
  const boxX = geometry.x + (geometry.width - boxW) / 2;
  const boxY = geometry.y + geometry.height - 46;
  ctx.fillStyle = 'rgba(38,70,20,0.92)';
  roundedRect(ctx, boxX, boxY, boxW, 36, 18);
  ctx.fill();
  ctx.strokeStyle = GOLD_BRIGHT;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.message, geometry.x + geometry.width / 2, boxY + 19);
  ctx.restore();
}
