// The Lantern Sheet — hand-in program (Node 22, standard library only).
//
// The game itself is the static site under game/ (open game/index.html in a
// desktop browser, or serve the folder). This program copies game/ and
// screenshots/ beside it into the output directory and writes dossier.json
// with the vendored make.fun library, exactly as the grader will rebuild it.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Without MAKEFUN_OUTPUT_DIR the output is /output, the grader's mount.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoDir, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoDir, 'screenshots'))) {
  cpSync(join(repoDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

// The bounty's caps: dossier text budget, at most four screenshots of at
// most 256 KiB each, and the game tree limits the scorer enforces.
const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log(`Lantern Sheet handed in: game/, screenshots/ and dossier.json (${dossier.length} bytes) -> ${outputDir}`);
