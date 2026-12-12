// SUNPETAL MAZE — The Shifting Garden: make.fun entry program (Node 22, standard library only).
// Copies this directory's game/ and screenshots/ to the output directory and writes
// dossier.json there with the vendored make.fun library. The game itself is plain static
// files under game/ that a desktop browser loads offline; no build step, no network.
// Locally:  node serve.ts            (play at http://localhost:8080)
//           MAKEFUN_OUTPUT_DIR=out node main.ts   (produce the dossier in ./out)
// Screenshots in screenshots/ are real game scenes (see shots.json and
// game/src/shots.js): cover mid-run on Terrace 3, title, Violet Dusk, and the
// terrace-clear grade screen, each 1280×800.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const entryDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outputDir, { recursive: true });
cpSync(join(entryDir, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(entryDir, 'screenshots'))) {
  cpSync(join(entryDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

// The scorer's caps for this bounty: dossier text budget, at most 4 screenshots of at
// most 256 KiB each, and the game tree size limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
  console.log('dossier.json written to ' + outputDir);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error('dossier refused: ' + err.message);
  process.exitCode = 1;
}
