// Lanternfall Tactics — hand-in program for the make.fun turn-based tactics
// bounty (best-turn-based-tactics-game-20261213-1600), December 2026.
// The game itself is the static site under game/ (open game/index.html in a
// desktop browser; no network, no build step). This program copies game/ and
// screenshots/ into the grader's /output (MAKEFUN_OUTPUT_DIR locally) and
// writes dossier.json with the vendored make.fun library, refusing loudly
// when a screenshot or file would break the gate caps.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps: dossier text 160 KiB, at most 4 screenshots of 256 KiB,
// game/ within 993 entries / 48 MiB, paths within 1000 UTF-8 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const bytes = (dossier as Uint8Array).byteLength ?? dossier.length;
  console.log(`Lanternfall Tactics: game/, screenshots/ and dossier.json (${bytes} bytes) written to ${out}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`Lanternfall Tactics: dossier refused — ${err.message}`);
  console.error('Check screenshots/ holds 3-4 PNG/JPEG images, each at most 256 KiB.');
  process.exitCode = 1;
}
