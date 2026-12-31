# AL-HASHIM Management — essai et installation privée

## Essayer dans son navigateur

[Ouvrir la démonstration AL-HASHIM](https://al-hashim-essai-ac9c38227e7c.deed.page/)

Choisir **Administrateur** pour parcourir les dix modules, ou un autre profil pour tester son espace. Sur mobile, ouvrir le menu en haut à gauche. **Changer de profil** ramène au choix des espaces. Aucun identifiant du centre n'est nécessaire. L'adresse est une publication statique tierce sans échéance programmée, pas une garantie de disponibilité ni l'adresse du serveur privé. Les adresses d'aperçu internes à Arena ne sont pas des liens publics.

- **Données fictives uniquement.** Ni les comptes du centre, ni sa base PostgreSQL ne sont accessibles depuis ce fichier. Les rôles sont des simulations locales, pas une authentification. Les PDF sont marqués SPÉCIMEN.
- Les essais restent dans le stockage de ce navigateur pour cette adresse. Ils ne suivent pas les visiteurs sur d'autres appareils. Une fenêtre privée, l'effacement du stockage ou la saturation du navigateur peuvent les faire perdre. Export JSON depuis **Paramètres & Sécurité** dans le profil Administrateur.
- **Version hors ligne** télécharge le fichier indépendant. Conserver et ouvrir ce fichier dans un navigateur avec JavaScript et WebAssembly. C'est une nouvelle copie avec des exemples, pas une sauvegarde des essais de la page en ligne. Le comportement du stockage des fichiers locaux dépend du navigateur.
- Le fichier autonome `public/al-hashim-essai.html` peut également être récupéré dans les fichiers du projet. Pour le reconstruire avec Node 22 après modification des modules : `npm ci` puis `node portable/build.mjs`. Cette étape ne se connecte pas à PostgreSQL et ne publie rien. Il faut publier séparément toute nouvelle version et vérifier son adresse. Ne jamais publier le dossier du projet ou des exportations de données avec le fichier d'essai.

## Premier démarrage depuis le ZIP

Le fichier `LIRE-EN-PREMIER.txt` décrit les deux usages. Extraire le dossier entier, y compris les fichiers commençant par un point. Les commandes se lancent depuis le dossier où se trouve `package.json`. Utiliser Node.js 22.23 ou une version 22 plus récente avec npm 10. Une connexion Internet est requise à la première installation des dépendances.

- `node outils/verifier.mjs` contrôle les fichiers extraits d’après `SHA256SUMS`, sans dépendance ni accès Internet. Vérifier avant de compiler ou de modifier le code. Ce contrôle vérifie la concordance avec le manifeste, pas l’identité de l’expéditeur.
- Les sources Next.js (App Router), les API, les modèles PostgreSQL, le générateur PDF, l’illustration, la version d’essai autonome, ses sources et les tests sont fournis. `package-lock.json` fige les versions pour `npm ci`. Les dossiers `node_modules`, `.next`, les logs, les données d’exploitation et les secrets de configuration ne sont pas des fichiers de distribution.

### Option A — Docker Compose, installation sur un ordinateur

1. Installer Docker avec Compose V2 et Node.js 22. S’assurer que le port local 3000 est libre. `node outils/configurer.mjs --docker direction@example.org` crée **une seule fois** le fichier `.env`. Remplacer l’adresse d’exemple. Un `.env` existant n’est jamais écrasé. Conserver ce fichier de manière confidentielle : il contient les secrets d’installation.
2. Exécuter `docker compose up -d --build`, puis contrôler `docker compose ps`. Au premier démarrage sur un volume vide, PostgreSQL initialise `database/initial.sql` (structure Drizzle, 23 tables, sans données), puis `database/role-docker.sql` (rôle limité au service web). **Ne pas** réimporter ces fichiers sur une base existante. Le serveur web attend que PostgreSQL accepte les connexions. Il n’expose que le port local de l’ordinateur ; PostgreSQL n’est pas exposé sur Internet.
3. Ouvrir `http://127.0.0.1:3000` sur l’ordinateur installé. Le premier accès à l’API initialise la base vide avec les six formations, la grille tarifaire et le seul compte `admin`. Saisir le mot de passe initial du fichier `.env` (`ALHASHIM_ADMIN_PASSWORD`), puis le modifier dans **Utilisateurs & Rôles**. Retirer ensuite la valeur du mot de passe initial du fichier et relancer `docker compose up -d`. Ne pas changer les deux secrets du volume PostgreSQL : ces valeurs ne sont appliquées qu’au premier démarrage sur un volume vide. `SESSION_SECRET` doit rester défini.
4. Utiliser `docker compose stop` pour arrêter et `docker compose start` pour relancer. Conserver le même nom de projet et ne pas supprimer le volume `pgdata`. En cas de difficulté : `docker compose logs --tail 60 web db` (ne jamais publier les journaux sans les relire). Pour un accès depuis d’autres appareils, prévoir un hébergement HTTPS sécurisé ou un accès privé géré par le centre. Ne pas ouvrir directement le port de la base ou le serveur de développement.
5. Une sauvegarde de code n’est pas une sauvegarde du volume PostgreSQL. Configurer des sauvegardes PostgreSQL chiffrées, vérifier les restaurations sur une base distincte et protéger tous les exports contenant des données personnelles. Après une évolution de `src/db/schema.ts`, préparer et vérifier les migrations séparément : les scripts d’initialisation ne sont pas rejoués sur le volume existant.

### Option B — Application privée Next.js et PostgreSQL, sans Docker

Pour générer localement le modèle d’installation et les secrets : `node outils/configurer.mjs --postgres direction@example.org` (remplacer l’adresse), puis renseigner `DATABASE_URL` dans `.env`. Cette option est alternative à Docker. Sur un hébergeur, configurer directement les variables dans l’espace sécurisé prévu à cet effet.

L'installation de gestion est distincte de la démo publique et nécessite un hébergeur compatible avec Next.js et une base PostgreSQL privée et persistante. Ne pas y importer la base de test de l'environnement de développement.

1. Utiliser un dépôt **privé**, exclure les fichiers d'environnement et les sauvegardes. Installer les dépendances avec `npm ci` sous Node.js 22.
2. Créer une base PostgreSQL dédiée, vide, dans la région souhaitée. Configurer une connexion TLS et les sauvegardes automatisées avec rétention chez le fournisseur. Tester une restauration avant de collecter des données réelles.
3. Renseigner les variables côté serveur de `.env.example` via les paramètres de l'hébergeur ou dans un fichier `.env` non versionné : `DATABASE_URL`, `SESSION_SECRET` (valeur aléatoire privée d'au moins 32 caractères), `ALHASHIM_ADMIN_EMAIL` et `ALHASHIM_ADMIN_PASSWORD` (mot de passe initial unique d'au moins 12 caractères). Ne pas préfixer ces variables par `NEXT_PUBLIC_`.
4. Avec les bonnes variables définies, exécuter `npx drizzle-kit push` sur la base dédiée avant le premier lancement. La configuration Drizzle prend la même URL que l'application. Sur une base existante, sauvegarder d'abord et examiner toute migration avant de l'appliquer. Ne pas forcer un changement destructeur.
5. Construire le serveur avec `npm run build`, puis le déployer en HTTPS depuis le compte d'hébergement du centre. Sur Vercel, importer le dépôt privé dans un projet Next.js, définir les variables de production, puis déployer. Pour un hébergement Node autogéré, utiliser `npm start` derrière un proxy HTTPS. L'URL de production est celle que l'hébergeur attribue réellement au projet, pas un exemple de nom de domaine.
6. Vérifier `/api/health`, puis ouvrir la racine. Lors de la première initialisation privée, les six formations, les tarifs et le seul compte `admin` sont créés. Utiliser le mot de passe initial configuré, puis le modifier. Le paramètre de mot de passe initial peut alors être retiré de l'hébergement ; conserver `SESSION_SECRET`. Configurer l'identité du directeur et les contacts avant l'émission de documents.
7. Vérifier les comptes, les droits et les sauvegardes avec des données fictives. Les données factices de l'atelier local historique ne sont jamais destinées à un serveur public. Une installation existante conserve ses comptes : contrôler et désactiver les comptes d'exemple et remplacer leurs mots de passe avant toute ouverture.

Pour une installation sans Docker, on peut aussi appliquer `database/initial.sql` via un client PostgreSQL sur une base **vide**, à la place de `drizzle-kit push`, pas en plus. Ne pas appliquer `database/role-docker.sql` dans ce cas. Pour un lancement privé limité à l’ordinateur après compilation : `npm start -- --hostname 127.0.0.1`. Une installation sur une instance partagée doit utiliser son propre domaine HTTPS, sa propre base et son propre secret de session.

## Contrôles et reconstruction

- `npm ci --include=dev` installe les versions verrouillées. Après configuration de PostgreSQL : `npx next typegen`, `npm exec tsc -- --noEmit --pretty false`, puis `npm run build`.
- `node --experimental-strip-types --test tests/scolarite.test.mjs` vérifie cinq cas d’inscription, de tranches et de remises.
- `node portable/build.mjs` reconstruit la démo hors ligne à partir des composants communs et du schéma. Le code d’authentification du serveur n’est pas intégré à la démo.
- Le programme facultatif `node portable/test-browser.mjs` s’exécute avec `playwright-core` (version de référence 1.56.1) et un binaire Chromium (`CHROMIUM_PATH`). Ces outils de test sont externes au logiciel. Sans argument il teste le fichier local hors ligne. Il accepte en argument l’adresse du **fichier d’essai uniquement**. Il n’utilise aucun compte ni donnée du serveur.
- Pour régénérer la structure sur un poste de développement : `npx drizzle-kit export --dialect=postgresql --schema=./src/db/schema.ts`. Conserver l’en-tête et la transaction de `database/initial.sql`. Cette opération n’exporte aucune donnée.

La démo autonome ne nécessite aucun mot de passe. Le mode serveur de développement historique est réservé à une base de test vide nommée `app_db` sur l’interface locale, sans variables d’installation privée ni hébergement Vercel. Il exige désormais un mot de passe de test `ALHASHIM_LOCAL_DEMO_PASSWORD` de 12 à 256 caractères pour ses quatre profils locaux. Ne pas le configurer pour une installation privée. Les coordonnées de `src/lib/seed.ts` et `portable/fixtures.ts` sont des exemples fictifs ; ne pas les utiliser pour contacter des personnes.

## Refaire une archive de code

Après toute modification, relire les sources et mettre à jour la liste de fichiers de `outils/archiver.py` pour les nouveaux types de ressources. Avec Python 3.10 ou plus récent, `python3 outils/archiver.py ../livraison` crée un ZIP local non chiffré et son manifeste interne. Un fichier existant n’est pas remplacé. Avant de partager l’archive, préférer le mode `python3 outils/archiver.py ../livraison-privee --chiffrer` avec la bibliothèque Python `pyzipper==0.4.0` installée dans un environnement isolé. Utiliser un code aléatoire distinct de tous les mots de passe de l’établissement et le conserver en lieu sûr. L’outil ne met rien en ligne. Ne jamais placer les archives dans `public/` ni partager le fichier `.env`.
