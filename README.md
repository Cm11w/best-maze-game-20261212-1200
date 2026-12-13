# SUNPETAL MAZE — The Shifting Garden

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Cm11w/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Cm11w/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A sunlit hedge-maze game. You are the gardener of five terraces that keep
shifting under you: vine doors blink and flip, bees patrol the corridors, and
the golden EXIT gate stays locked until every Sun Seed hidden in the dead
ends is gathered. The clock is always running.

Final-heat visual revision for the make.fun bounty: the golden EXIT gate is
drawn larger with a pulsing gold ring, sun rays and a big EXIT sign clamped
wholly inside the frame, and the gardener, compass-flower arrow and Garden
Map markers are enlarged so the whole run reads at contact-sheet size. The
concept and mechanics are unchanged.

## How to play

- Collect **every Sun Seed** (amber suns tucked into dead ends) to unlock the
  golden **EXIT** gate, then reach the gate before time runs out.
- **Bee patrols** walk real maze routes; a sting costs **6 seconds** and
  knocks you back a cell.
- **Vine doors** open and close on their own cycles. They blink with a
  countdown before flipping, and they are always shortcuts — the maze stays
  solvable without them, but a closed vine can ruin a planned route.
- **Hedge shears**: face a green hedge and cut a permanent shortcut through
  it. Shears are limited; a spare pair hides in a dead end.
- The **compass flower** arrow orbiting the gardener points at the nearest
  remaining seed (by maze route), then at the gate once it opens.
- The **Garden Map** fills in as you explore, with your golden trail, revealed
  seeds, bees on explored ground, and the gate.
- Score rewards seeds, time to spare, and beating the par step count, with an
  S/A/B/C grade per terrace.

## The five terraces

Morning Beds (15×11), Noon Rows (19×13), Sunpetal Court (21×15), Violet Dusk
(25×17), and Golden Dawn (27×19) — each bigger, with more seeds, more bees,
more vine doors, and a different hour of light. Every maze is procedurally
grown from a seed.

## Controls

- **WASD / arrow keys** — walk the corridors
- **Click a corridor** — stroll there along the maze route
- **Space / E** — cut the hedge you are facing (uses one pair of shears)
- **P / Esc** — pause · **R** — restart terrace · **M** — mute
- **Enter** — confirm · **1–5** — choose terrace on the title screen

Sound is synthesized with WebAudio (leaf-rustle steps, seed chimes, bee buzz,
gate chord, birdsong) and starts after your first interaction.

## Running it

The game is plain static files with no build step and no network requests:
serve the `game/` folder with any static server, or run `node serve.ts` in
this directory and open http://localhost:8080. `node main.ts` (Node 22)
copies `game/` and `screenshots/` to the output directory and writes
`dossier.json`; locally, set `MAKEFUN_OUTPUT_DIR=out`.

Source layout: `game/src/` holds one job per file — `config.js` (terraces and
palettes), `maze-generator.js` (seeded maze, vine doors, route finding),
`garden-world.js` (run rules), `bee-patrols.js`, `render-garden.js`,
`render-hud.js` (HUD, Garden Map, overlays), `input-controls.js`,
`garden-audio.js`, `shots.js` (deterministic screenshot scenes), `main.js`.

The four screenshots are genuine scenes of the game itself, reproducible via
`?shot=cover|title|dusk|win&seed=20261212` (see `shots.json`): a mid-run
Terrace 3 with trail and Garden Map partly filled, the title screen, Violet
Dusk on Terrace 4, and the terrace-clear grade screen. The game runs fully
offline — no network requests, no cookies, no service worker.
