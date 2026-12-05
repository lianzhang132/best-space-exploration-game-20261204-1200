// Vesper Reach — the entry program. Copies game/ and screenshots/ from this
// repository into the output directory and writes dossier.json there with
// buildDossier from vendor/makefun-game.ts, exactly as the gate rebuilds it.
//
// Runs on Node 22, standard library only. Outside the grader,
// MAKEFUN_OUTPUT_DIR stands in for /output. Both runs must write the same
// bytes: the copy is a plain recursive copy and buildDossier is deterministic
// over the same inputs, so the dossier is byte-identical run to run.

import { chmodSync, cpSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The gate's caps for this bounty (RULES.txt, "The gate" and "The dossier").
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// Start from a clean output directory so a stale file can never leak in.
// /output is a mount point owned by root and the program runs as an
// unprivileged user, so it cannot remove, recreate or chmod the directory
// itself (rmSync('/output') fails EPERM and the grade run exits 1) —
// clear only the entries inside it.
// cpSync preserves the read-only modes of /bot, so a stale game/ or
// screenshots/ left by an earlier run in the same output directory could
// not be deleted otherwise — make the tree writable first, then remove it.
function makeRemovable(path: string): void {
  if (statSync(path).isDirectory()) {
    for (const entry of readdirSync(path)) makeRemovable(join(path, entry));
    chmodSync(path, 0o755);
  } else {
    chmodSync(path, 0o644);
  }
}

mkdirSync(outDir, { recursive: true });
for (const entry of readdirSync(outDir)) {
  const stale = join(outDir, entry);
  makeRemovable(stale);
  rmSync(stale, { recursive: true, force: true });
}

for (const dir of ['game', 'screenshots']) {
  cpSync(join(repoRoot, dir), join(outDir, dir), { recursive: true });
}

const dossier = buildDossier(outDir, CAPS);
const dossierPath = join(outDir, 'dossier.json');
writeFileSync(dossierPath, dossier);
// The grader reads /output as another user: pin world-readable mode
// regardless of the process umask.
chmodSync(dossierPath, 0o644);

// Short summary: how much game the entry hands in, for the build log.
function treeBytes(dir: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = treeBytes(path);
      files += sub.files;
      bytes += sub.bytes;
    } else {
      files += 1;
      bytes += statSync(path).size;
    }
  }
  return { files, bytes };
}
const gameTree = treeBytes(join(outDir, 'game'));
console.log(`vesper-reach: wrote ${outDir}/dossier.json (${dossier.length} bytes)`);
console.log(`vesper-reach: game/ holds ${gameTree.files} files, ${gameTree.bytes} bytes; screenshots/ holds 4 images`);
