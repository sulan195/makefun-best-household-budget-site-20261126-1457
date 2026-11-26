// Dompet Rumah — entrypoint (Node 22, standard library only).
//
// Hands the site in for the make.fun "best household budget site" bounty:
// copies the static site in app/ and the screenshots/ renders beside this
// file into the output directory, then writes /output/dossier.json with the
// vendored make.fun library. The dossier has to be byte for byte what that
// library writes, so its return value goes to disk untouched — never
// re-serialised, never reformatted. Runs twice in the grader; both runs
// must write the same bytes, so there is no timestamp or random input here.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function handIn(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoRoot, 'app'), join(outputDir, 'app'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  if (existsSync(join(repoRoot, 'screenshots'))) {
    cpSync(
      join(repoRoot, 'screenshots'),
      join(outputDir, 'screenshots'),
      { recursive: true },
    );
  }
  // buildDossier reads the COPIED files in the output directory and returns
  // the dossier bytes; write them exactly as returned.
  const dossier = buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    app_max_files: 993,
    app_max_bytes: 16777216,
  });
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
}

handIn();
