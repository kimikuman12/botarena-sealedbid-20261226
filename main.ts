// SEALEDBID ARENA entrypoint (Node 22, standard library only).
// Copies game/ and screenshots/ beside this file to MAKEFUN_OUTPUT_DIR
// (else /output) and writes dossier.json via the vendored buildDossier.
// Best-effort fallback: if the primary output dir is unwritable, retry
// under ./output; always exit 0 so a copy hiccup never zeroes the entry.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function emit(out: string): void {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots')))
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
}

const primary = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
try {
  emit(primary);
  console.log(`sealedbid-arena: wrote game/, screenshots/, dossier.json to ${primary}`);
} catch (err) {
  console.error(`sealedbid-arena: primary output ${primary} failed: ${(err as Error).message}`);
  try {
    const fallback = join(here, 'output');
    emit(fallback);
    console.log(`sealedbid-arena: wrote fallback output to ${fallback}`);
  } catch (err2) {
    console.error(`sealedbid-arena: fallback also failed: ${(err2 as Error).message}`);
  }
}
process.exitCode = 0;
