// Emberfall Vale: the hand-in program (Node 22, standard library only).
// It copies game/ and screenshots/ from beside this file into the output
// directory and writes dossier.json with buildDossier from the vendored
// make.fun library. Outside the grader, MAKEFUN_OUTPUT_DIR stands in
// for /output:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync, readdirSync, lstatSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossierText = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossierText);
  const shotCount = readdirSync(join(out, 'screenshots'), { withFileTypes: true }).filter((entry) => entry.isFile() && !entry.name.startsWith('.')).length;
  console.log('Emberfall Vale: dossier.json ' + Buffer.byteLength(dossierText) + ' bytes, ' + shotCount + ' screenshots, written to ' + out);
} catch (err) {
  if (err instanceof DossierError) {
    console.error('main.ts: no dossier.json written: ' + err.message);
    console.error(listProblems(out));
    process.exitCode = 1;
  } else {
    throw err;
  }
}

// A short, plain list of what in the copied tree would break the gate's
// caps, so a local run names the problem instead of failing silently.
function listProblems(rootDir) {
  const lines = [];
  const gameDir = join(rootDir, 'game');
  let entries = 0;
  let bytes = 0;
  const walk = (dir, rel) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const relPath = rel ? rel + '/' + entry.name : entry.name;
      entries += 1;
      if (Buffer.byteLength(relPath) > 1000) lines.push('  game/' + relPath + ' path over 1000 bytes');
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full, relPath);
      else if (entry.isFile()) bytes += lstatSync(full).size;
      else lines.push('  game/' + relPath + ' is not a plain file');
    }
  };
  try {
    walk(gameDir, '');
  } catch {
    lines.push('  game/ cannot be read');
  }
  if (entries > 993) lines.push('  game/ has ' + entries + ' entries (max 993)');
  if (bytes > 50331648) lines.push('  game/ totals ' + bytes + ' bytes (max 50331648)');
  const shotsDir = join(rootDir, 'screenshots');
  try {
    const shots = readdirSync(shotsDir, { withFileTypes: true }).filter((e) => e.isFile() && !e.name.startsWith('.'));
    if (shots.length > 4) lines.push('  screenshots/ has ' + shots.length + ' images (max 4)');
    for (const shot of shots) {
      const size = lstatSync(join(shotsDir, shot.name)).size;
      if (size > 262144) lines.push('  screenshots/' + shot.name + ' is ' + size + ' bytes (max 262144)');
    }
  } catch {
    lines.push('  screenshots/ cannot be read');
  }
  return lines.length > 0 ? lines.join('\n') : '  (no cap problem found by this walk; see buildDossier above)';
}
