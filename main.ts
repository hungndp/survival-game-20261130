// Emberfall Vale — the hand-in program (Node 22, standard library only).
// It copies game/ and screenshots/ from beside this file to /output and
// writes /output/dossier.json with the vendored make.fun library, exactly
// as the kit's starter does. Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The grader runs it twice; both runs must write identical bytes.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, INDEX_HTML_MAX_BYTES, GAME_PATH_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps (from the kit's reference/gate.json): only
// text_max_bytes shapes the dossier bytes; the rest refuse an entry the
// scorer would refuse, so the run fails loudly here instead of there.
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
  // Sanity: the dossier must be non-empty bytes the library actually wrote.
  const written = readFileSync(join(out, 'dossier.json'));
  if (written.length === 0) throw new Error('dossier.json came out empty');
  const text = new TextDecoder().decode(written);
  if (!text.includes('Emberfall Vale') && !text.includes('game/index.html')) {
    throw new Error('dossier.json does not name the game');
  }
  console.log(`main.ts: wrote ${written.length} bytes of dossier.json`);
  console.log(`main.ts: handed in ${countFiles(join(out, 'game'))} game files and ${countFiles(join(out, 'screenshots'))} screenshots`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; list every one so a local
  // run shows them all before the entry is submitted.
  console.error(`main.ts: no dossier.json written: buildDossier refuses this entry:`);
  for (const line of listRefusals(out, caps)) console.error(`  ${line}`);
  console.error(`(buildDossier stopped at the first it met: ${err.message})`);
  process.exitCode = 1;
}

// ---- refusal listing: every rule buildDossier would refuse, one line each ----

/** Count the plain files under a directory, recursively. */
function countFiles(dir: string): number {
  let total = 0;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) total += countFiles(join(dir, e.name));
    else if (e.isFile()) total += 1;
  }
  return total;
}

function listRefusals(dir: string, caps: DossierCaps): string[] {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');

  // game/: plain files only, within the file/byte/path caps, index.html present.
  const gameDir = join(dir, 'game');
  let gameFiles: { rel: string; bytes: number }[] = [];
  let gameEntries = 0;
  const walk = (relDir: string) => {
    let entries: ReturnType<typeof readdirSync>;
    try {
      entries = readdirSync(relDir === '' ? gameDir : join(gameDir, relDir), { withFileTypes: true });
    } catch {
      found.push(`dossier: game/${relDir} cannot be read`);
      return;
    }
    for (const e of entries) {
      const rel = relDir === '' ? e.name : `${relDir}/${e.name}`;
      gameEntries++;
      if (Buffer.byteLength(rel) > GAME_PATH_MAX_BYTES) {
        found.push(`dossier cap: game/${rel} is a path of ${n(Buffer.byteLength(rel))} bytes (max ${n(GAME_PATH_MAX_BYTES)})`);
      }
      const st = lstatSync(join(gameDir, rel));
      if (st.isDirectory()) walk(rel);
      else if (st.isFile()) gameFiles.push({ rel, bytes: st.size });
      else found.push(`dossier: game/${rel} is a symbolic link or special file (game/ holds plain files and directories only)`);
    }
  };
  if (!existsSync(gameDir)) {
    found.push('dossier: game/ is missing or not a directory');
  } else {
    walk('');
    if (gameEntries > caps.game_max_files) {
      found.push(`dossier cap: game/ has ${n(gameEntries)} files and directories (max ${n(caps.game_max_files)})`);
    }
    const total = gameFiles.reduce((sum, f) => sum + f.bytes, 0);
    if (total > caps.game_max_bytes) {
      found.push(`dossier cap: game/'s files come to ${n(total)} bytes (max ${n(caps.game_max_bytes)})`);
    }
    const index = gameFiles.find((f) => f.rel === 'index.html');
    if (!index) found.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
    else if (index.bytes > INDEX_HTML_MAX_BYTES) {
      found.push(`dossier cap: game/index.html is ${n(index.bytes)} bytes (max ${n(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  // screenshots/: 3-4 PNG/JPEG files, each within the byte cap, valid names.
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!existsSync(shotsDir)) {
    found.push('dossier: screenshots/ is missing or not a directory');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) {
      found.push(`dossier cap: screenshots/ has ${n(shots.length)} files (max ${n(maxShots)}): ${shots.join(', ')}`);
    }
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const bytes = lstatSync(join(shotsDir, name)).size;
      if (bytes > maxShotBytes) {
        found.push(`dossier cap: screenshots/${name} is ${n(bytes)} bytes (max ${n(maxShotBytes)})`);
      }
      const head = readFileSync(join(shotsDir, name)).subarray(0, 8);
      if (!head.equals(pngMagic) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
  }
  return found;
}
