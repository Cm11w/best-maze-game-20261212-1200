// config.js — canvas layout, the five garden terraces, and their daylight palettes.
// Every terrace stays bright and readable; only the light shifts (morning, noon,
// afternoon, violet dusk, golden dawn) while hedges stay green and the EXIT stays gold.

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 800;

// Maze play field (left) and the garden-map panel (right), HUD strip on top.
export const MAZE_AREA = { x: 16, y: 80, w: 924, h: 704 };
export const PANEL_AREA = { x: 956, y: 80, w: 308, h: 704 };
export const HUD_HEIGHT = 64;

export const PLAYER_SPEED = 6.2; // cells per second, smooth tween between cells
export const STING_TIME_PENALTY = 6; // seconds lost per bee sting
export const SEED_SCORE = 250;

export const TERRACES = [
  {
    name: 'Terrace 1 · Morning Beds', cols: 15, rows: 11, seeds: 3, bees: 1,
    vines: 2, timeLimit: 95, shears: 1, beeSpeed: 2.0, loops: 5,
    palette: {
      sky: '#bfe8ff', hedge: '#2e7d3b', hedgeDark: '#1f5c2a', hedgeLight: '#57b368',
      path: '#f7ecd2', pathEdge: '#e3d0a4', stone: '#e9dcba', flower: '#ff8fb2',
      panel: '#fff8e6', ink: '#274018',
    },
  },
  {
    name: 'Terrace 2 · Noon Rows', cols: 19, rows: 13, seeds: 4, bees: 2,
    vines: 3, timeLimit: 115, shears: 1, beeSpeed: 2.3, loops: 8,
    palette: {
      sky: '#a5dcff', hedge: '#27803a', hedgeDark: '#175c28', hedgeLight: '#4cb35e',
      path: '#faf0d4', pathEdge: '#e6d3a6', stone: '#ecdfba', flower: '#ffd166',
      panel: '#fff9e8', ink: '#22400f',
    },
  },
  {
    name: 'Terrace 3 · Sunpetal Court', cols: 21, rows: 15, seeds: 5, bees: 3,
    vines: 4, timeLimit: 135, shears: 2, beeSpeed: 2.6, loops: 11,
    palette: {
      sky: '#ffe3ae', hedge: '#2f7a34', hedgeDark: '#1d5624', hedgeLight: '#63b957',
      path: '#fbeed3', pathEdge: '#e8cf9e', stone: '#f0e0b8', flower: '#ff7d9c',
      panel: '#fff7e0', ink: '#2c4212',
    },
  },
  {
    name: 'Terrace 4 · Violet Dusk', cols: 25, rows: 17, seeds: 6, bees: 4,
    vines: 5, timeLimit: 155, shears: 2, beeSpeed: 2.9, loops: 14,
    palette: {
      sky: '#d9c2ff', hedge: '#33683f', hedgeDark: '#21452c', hedgeLight: '#5d9c6a',
      path: '#f3e8d8', pathEdge: '#d9c4a8', stone: '#e7d8c2', flower: '#c39bff',
      panel: '#f6efff', ink: '#33244d',
    },
  },
  {
    name: 'Terrace 5 · Golden Dawn', cols: 27, rows: 19, seeds: 7, bees: 5,
    vines: 6, timeLimit: 180, shears: 3, beeSpeed: 3.2, loops: 18,
    palette: {
      sky: '#ffd98a', hedge: '#2c7434', hedgeDark: '#1a4f22', hedgeLight: '#5cb85a',
      path: '#fdf0d0', pathEdge: '#eccf92', stone: '#f4e2b2', flower: '#ff9e57',
      panel: '#fff6da', ink: '#3a2c08',
    },
  },
];

export const GOLD = '#ffb703';
export const GOLD_BRIGHT = '#ffd60a';
export const AMBER = '#fb8500';
