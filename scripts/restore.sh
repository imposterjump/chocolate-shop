#!/bin/sh
# Puts a backup back, over everything that is in the database now:
#   docker compose run --rm restore 2027-01-02_22-00-00
set -eu
from="/backups/${1:?Which backup? The name of a folder in backups/}"
(cd "$from" && sha256sum -c -s sums.txt) || { echo "This backup is not whole: $from" >&2; exit 1; }

name=$(psql -Atc 'SELECT current_database()' "$DATABASE_URL")
printf 'Everything in the database "%s" goes, and the backup %s takes its place.\nStop the app first. Type the name of the database to go on: ' "$name" "$1"
read -r answer
[ "$answer" = "$name" ] || { echo 'Nothing was changed.' >&2; exit 1; }

# The photos first: if the rest fails, there are some too many, never too few
tar -xf "$from/photos.tar" -C /data/uploads
# One transaction: all of it, or the database stays as it was. Written out first, a pipe would hide a broken dump.
# Whoever still works in the database would let this wait for ever, so it gives up after ten seconds
pg_restore --no-owner --no-privileges --file=/tmp/all.sql "$from/database.dump"
psql --quiet --single-transaction --set=ON_ERROR_STOP=1 --output=/dev/null \
  --command="SET client_min_messages = warning; SET lock_timeout = '10s'" \
  --command='DROP SCHEMA public CASCADE' --command='CREATE SCHEMA public' --file=/tmp/all.sql "$DATABASE_URL"
echo "The backup is in \"$name\". If the app is newer than the backup: docker compose run --rm migrate"
