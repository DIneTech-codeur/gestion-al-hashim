// Vérifie une copie extraite, sans npm, sans réseau et sans lecture du .env.
import { createHash } from 'node:crypto';
import { readFile, realpath, lstat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, resolve, sep } from 'node:path';

const root = await realpath(fileURLToPath(new URL('../', import.meta.url)));
const manifest = await readFile(join(root, 'SHA256SUMS'), 'utf8').catch(() => null);
if (!manifest) {
  console.error('SHA256SUMS absent : lancez ce contrôle depuis la copie extraite du ZIP complet.');
  process.exit(1);
}
let errors = 0;
const inventory = new Set();
for (const line of manifest.trimEnd().split(/\r?\n/)) {
  const match = line.match(/^([a-f0-9]{64})  ([\w./-]+)$/);
  if (!match) throw new Error('Format du manifeste non reconnu.');
  const [, expected, relative] = match;
  const path = resolve(root, relative);
  if (!path.startsWith(root+sep) || inventory.has(relative) || relative.split('/').some(p => !p || p==='.' || p==='..' || (p.startsWith('.env') && p!=='.env.example'))) throw new Error('Chemin de manifeste incorrect.');
  inventory.add(relative);
  try {
    if (!(await lstat(path)).isFile() || !(await realpath(path)).startsWith(root+sep)) throw new Error('Fichier manquant ou déplacé.');
    const actual = createHash('sha256').update(await readFile(path)).digest('hex');
    if (actual !== expected) throw new Error('Contenu modifié.');
  } catch {
    console.error(`Absent ou différent : ${relative}`);
    errors++;
  }
}
if (errors) {
  console.error(`${errors} fichier(s) à contrôler sur ${inventory.size}. Si vous n’avez rien modifié, extrayez à nouveau le ZIP.`);
  process.exitCode = 1;
} else console.log(`AL-HASHIM : ${inventory.size} fichiers vérifiés, tous conformes au manifeste SHA-256.`);
