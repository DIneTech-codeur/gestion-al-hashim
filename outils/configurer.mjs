// Préparation locale uniquement : aucune connexion réseau, aucun secret dans les logs.
import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';

const [mode, contact, ...rest] = process.argv.slice(2);
if (!['--docker', '--postgres'].includes(mode) || !contact || rest.length ||
    !/^[\w.+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(contact) || contact.length > 254) {
  console.error('Usage : node outils/configurer.mjs --docker votre-adresse@example.org\n   ou : node outils/configurer.mjs --postgres votre-adresse@example.org');
  process.exit(1);
}

const generate = () => randomBytes(32).toString('hex');
const settings = [
  '# AL-HASHIM Management – fichier privé, à conserver hors des sauvegardes de code.',
  `SESSION_SECRET=${generate()}`,
  `ALHASHIM_ADMIN_EMAIL=${contact.toLowerCase()}`,
  `ALHASHIM_ADMIN_PASSWORD=${randomBytes(24).toString('base64url')}`,
];
if (mode === '--docker') {
  // Le service web n'a pas accès au mot de passe du propriétaire PostgreSQL.
  settings.push(`POSTGRES_PASSWORD=${generate()}`, `ALHASHIM_DB_PASSWORD=${generate()}`);
} else {
  settings.push('# À compléter avec la chaîne de connexion de la base privée avant de démarrer.', 'DATABASE_URL=');
}
try {
  await writeFile(new URL('../.env', import.meta.url), settings.join('\n') + '\n', {mode: 0o600, flag: 'wx'});
  console.log('Fichier .env créé à la racine du projet. Ne le partagez pas.');
  console.log('Premier accès : admin. Le mot de passe initial est la valeur ALHASHIM_ADMIN_PASSWORD du fichier .env.');
  console.log(mode === '--docker' ? 'Suite : docker compose up -d --build' : 'Suite : complétez DATABASE_URL dans .env et suivez README-DEPLOIEMENT.md.');
} catch (err) {
  if (err.code !== 'EEXIST') throw err;
  console.error('Un fichier .env existe déjà. Par sécurité, rien n’a été remplacé.');
  process.exitCode = 1;
}
