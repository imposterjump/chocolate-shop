#!/bin/sh
# One backup: the database and the photos, in backups/<date>/. The 14 newest stay. Runs in a container with the tools of
# PostgreSQL, so a server needs nothing but Docker: docker compose run --rm backup
set -eu
umask 077 # names, phones and addresses of customers are in here
KEEP=14
to="/backups/$(TZ=Asia/Dubai date +%Y-%m-%d_%H-%M-%S)"

mkdir "$to.part" # gets its name when it is whole, so nobody ever restores half a backup
trap 'rm -rf "$to.part"' EXIT # one that fails every night must not fill the disk
# The database first: a photo that comes in meanwhile is one too many, never one too few
pg_dump --format=custom --no-owner --no-privileges --file="$to.part/database.dump" "$DATABASE_URL"
tar -cf "$to.part/photos.tar" -C /data/uploads .
pg_restore --file=/dev/null "$to.part/database.dump" # reads all of it once
(cd "$to.part" && sha256sum database.dump photos.tar > sums.txt)
mv "$to.part" "$to"

# Only now, with a good one more. Also what a run that was killed has left, but never the one of somebody at work
find /backups -mindepth 1 -maxdepth 1 -name '*.part' -mtime +0 -exec rm -rf {} +
find /backups -mindepth 1 -maxdepth 1 -name '????-??-??_??-??-??' | sort -r | tail -n +$((KEEP + 1)) | xargs -r rm -rf
echo "$(basename "$to"): $(du -h "$to/database.dump" | cut -f1) database, $(du -h "$to/photos.tar" | cut -f1) photos"
