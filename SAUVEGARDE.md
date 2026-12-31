# Sauvegarde de la base

Installation Docker, chaque fin de journée :

    docker compose exec -T db pg_dump -U postgres -Fc alhashim > alhashim.dump

Hébergement en ligne :

    pg_dump "$DATABASE_URL" -Fc -f alhashim.dump

Restaurer, toujours d'abord sur une base vide de test :

    pg_restore --clean --if-exists -d "URL_BASE_DE_TEST" alhashim.dump

Gardez une copie hors de l'ordinateur et datez les fichiers. Elle contient des données personnelles.

## Sauvegarde automatique (GitHub, dépôt privé)

1. Settings > Secrets and variables > Actions : créer DATABASE_URL (adresse Neon) et BACKUP_PASSPHRASE (longue phrase, à garder ailleurs aussi).
2. Onglet Actions > Sauvegarde de la base > Run workflow pour un premier essai.
3. Chaque copie est téléchargeable 90 jours. Pour l'ouvrir : gpg -d base.dump.gpg > base.dump, puis pg_restore sur une base de test.
