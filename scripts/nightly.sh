#!/bin/bash
# Every night, by cron on the server (docs/SERVER.md): a backup, and one copy of it that may leave the server.
# Only ~/backup-key opens that copy, so the owner keeps the same key in a second place
set -euo pipefail
cd "$(dirname "$0")/.."

docker compose run --rm -T backup
# The backups belong to root in the container: it reads the newest one, and the server writes it encrypted
docker compose run --rm -T backup sh -c 'cd /backups && tar -c "$(ls -d 20??-??-??_??-??-?? | tail -n 1)"' |
  openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -pass "file:$HOME/backup-key" -out backups/away.part
mv backups/away.part backups/away.tar.enc
