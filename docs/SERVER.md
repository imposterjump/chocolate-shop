# The shop on a server

For whoever sets up the server and brings new versions to it. What the owner does every day is in [OWNER-GUIDE](OWNER-GUIDE.md), why it is built like this in [ARCHITECTURE 18](ARCHITECTURE.md#18-docker-and-commands).

**State: played through on the PC with Docker on 2027-01-02, both shops side by side, never on a real server.** Caddy itself, and everything about the domain and HTTPS, has not been tried at all. What was tried is in [PROGRESS](PROGRESS.md), P7-01 and P7-06.

## What stands where

One server, Ubuntu LTS, 4 processor cores, 8 GB of memory, 80 GB of disk, near the UAE. On it three things, each in Docker:

| Folder | Project | What it is |
|---|---|---|
| `/srv/shop-live` | `shop-live` | The shop for customers, with its own database and photos |
| `/srv/shop-test` | `shop-test` | The address to test on: the same files, another `.env`, another database |
| `/srv/shop-live`, `compose.caddy.yaml` | `caddy` | The only door to the internet: HTTPS for both, and the password in front |

Both folders are a checkout of this repository, with a key of GitHub that may only read. App and database have **no open ports**. Docker writes past the firewall of Ubuntu, so a `ports:` line there would put the database on the internet.

## Once

1. **The server:** sign in with a key only, never with a password, and not as root. Open ports: 22, 80, 443. Automatic security updates. Docker Engine with Compose from Docker's own source. Then, once, for the user who does everything below:
   `sudo usermod -aG docker $USER` (sign in again) and `sudo install -d -o $USER -g $USER /srv/shop-live /srv/shop-test`
2. **The domain:** records of type A for the shop, for `www` and for the address to test on, all to the server. **No AAAA yet:** with IPv6 all these visitors could count as one, see step 4 of [P7-01](phases/7-go-live.md#p7-01--server-domain-https-test-address).
3. **The code:** a checkout in both folders, and in each a folder `backups` that only this user can open (`mkdir -m 700 backups`).
4. **The settings:** `.env` in both folders, see below, and `.env.caddy` in `/srv/shop-live`. All secrets are made here, **nothing is copied from the PC**. `chmod 600 .env .env.caddy`.
5. **Two keys,** readable only for this user (`umask 077` first):
   - For forms, kept for good: `openssl rand -base64 32 > ~/actions-key`. If it changes, a form that was open during an update has to be loaded again, nothing worse.
   - For the copies that leave the server: `openssl rand -base64 48 > ~/backup-key`. **The owner keeps the same key in a second place,** for example in a password manager. If the server is gone and the key with it, nobody can open these copies any more.
6. **Caddy,** in `/srv/shop-live`: `docker compose --env-file .env.caddy -f compose.caddy.yaml up -d`. It makes the network `web` that the two apps join, so it comes first.
7. **The first version:** "A new version", below.
8. **The backup every night,** `crontab -e` as this user, not as root, who has no `~/backup-key`. 3 o'clock in Dubai (the clock of the server is UTC):
   `0 23 * * * bash /srv/shop-live/scripts/nightly.sh >> /srv/shop-live/backups/log.txt 2>&1`

### `.env` on the server

Like [.env.example](../.env.example), with these differences. `src/lib/env.ts` checks it when the app starts and names what is missing.

| Line | Shop | Address to test on |
|---|---|---|
| `COMPOSE_FILE` | `compose.prod.yaml`, in both. Without it Docker takes the file for the PC | |
| `COMPOSE_PROJECT_NAME` | `shop-live` | `shop-test`. Also the name of the database |
| `COMPOSE_PROFILES` | `db`. Empty with a database of a cloud | `db` |
| `RELEASE` | The commit that runs, for example `a1b2c3d` | The commit that is tried |
| `APP_ENV` | `production` | `staging` |
| `APP_URL` | The public address with `https://` | Its own address |
| `DB_PASSWORD` | `openssl rand -hex 24` | Another one |
| `DATABASE_URL` | `postgresql://shop:<DB_PASSWORD>@db:5432/shop-live` | `…/shop-test` |
| `BETTER_AUTH_SECRET` | `openssl rand -base64 32` | Another one |
| `DEMO_SIGN_IN` | Leave out. Production refuses to start with it | `true`, if wanted |
| `UPLOADS_DIR` | Leave out, `compose.prod.yaml` sets it | |
| `SMTP_…`, `MAIL_FROM` | From the email service (P7-03). Until then no email leaves, also no invitation for the team | The same |
| `OWNER_EMAIL`, `OWNER_PASSWORD` | For the first `migrate`, which makes the owner. **Then take the password out again** and start the app once more: `docker compose up -d --no-deps --wait app` | The same |
| `VAPID_…` | For notifications, after the first build: `docker run --rm shop-tools:<commit> npx web-push generate-vapid-keys` | Others |

`.env.caddy` has four lines. The last one comes from `docker run --rm -it caddy:2.11-alpine caddy hash-password` and stands in single quotes, because it holds `$`:

```bash
SHOP_DOMAIN=shop.example.com
TEST_DOMAIN=test.example.com
GATE_USER=layl
GATE_HASH='…'
```

**Samples for the address to test on,** after its first start. The real shop refuses them:
`docker compose run --rm migrate sh -c 'npm run db:seed && chown -R node:node /data/uploads'`

## A new version

The images are built once. The address to test on gets them first, then the shop gets **the same** ones.

```bash
cd /srv/shop-test && git fetch && git checkout <commit>
RELEASE=$(git rev-parse --short HEAD)
for part in app tools; do docker build --target $part -t shop-$part:$RELEASE \
  --build-arg NEXT_DEPLOYMENT_ID=$RELEASE --secret id=actions_key,src=$HOME/actions-key . || break; done
```

Then in `/srv/shop-test`, and when everything is fine there in `/srv/shop-live`, maybe days later:

```bash
git fetch && git checkout <commit>
RELEASE=$(git rev-parse --short HEAD)   # never with export: it would count more than the line in .env, also when going back
sed -i "s/^RELEASE=.*/RELEASE=$RELEASE/" .env
docker compose run --rm backup          # a way back, before anything changes
docker compose run --rm migrate && docker compose up -d --no-deps --wait app
```

**In this order.** A plain `docker compose up -d` takes the old app away first. If the new tables fail then, there is no shop at all. Here the old one goes on selling until the new one starts, and Caddy lets people wait for a few seconds instead of showing an error. The very first time it is the same, there is only nothing to save yet.

**If `Caddyfile` or `compose.caddy.yaml` has changed,** Caddy has to read it, in `/srv/shop-live`: `docker compose --env-file .env.caddy -f compose.caddy.yaml up -d --force-recreate`.

**If `migrate` fails,** the old version goes on selling, but `.env` already names the new one. First tell the database that the failed change is taken back, otherwise it refuses every later one. Then write the old commit into `.env` again:

```bash
docker compose run --rm migrate npx prisma migrate resolve --rolled-back <the name it has printed>
sed -i "s/^RELEASE=.*/RELEASE=<the commit before>/" .env
```

**Two rules for whoever changes the tables:**

1. The change has to suit the old version too: add first, remove in a later release.
2. A migration of more than one statement begins with `BEGIN;` and ends with `COMMIT;`. Then it is done whole or not at all. Without them the first half stays behind when the second one fails. A test watches over it.

## Back to the version before

```bash
sed -i "s/^RELEASE=.*/RELEASE=<the commit before>/" .env && docker compose up -d --no-deps --wait app
```

The tables stay as they are, that is why changes have to suit both versions. Keep the images of the last three releases, each has about 2.5 GB: `docker image ls shop-app`, then `docker image rm shop-app:<old> shop-tools:<old>`, and `docker builder prune --filter until=720h` for what building has left behind. **They never go to a public registry:** the key for forms can be read inside.

## When something is wrong

| What | Where to look |
|---|---|
| The shop does not answer | `docker compose ps`, then `docker compose logs --tail 100 app`. A missing setting is named there |
| `/api/health` says 503 | The database: `docker compose logs --tail 100 db`. The app recovers by itself when it is back |
| No HTTPS | `docker compose --env-file .env.caddy -f compose.caddy.yaml logs --tail 100`. Mostly the domain does not lead here yet |
| The data is wrong or gone | `docker compose stop app`, then `docker compose run --rm backup`: **whatever was ordered since the last copy is only in there.** It pushes out the oldest of the 14. Then `docker compose run --rm restore <folder in backups>`, `docker compose run --rm migrate`, `docker compose up -d --no-deps --wait app` |
| The server is gone | On a new one: "Once", steps 1 to 6, with `~/backup-key` from its second place. Build the version, then in `/srv/shop-live` unpack and restore the newest copy [as below](#the-copies-of-the-night), `migrate`, start the app, then step 8. What was ordered since that night is lost |

## The copies of the night

`scripts/nightly.sh` makes one backup in `backups/<date>/`, 14 stay. Then it writes `backups/away.tar.enc`, the newest one, encrypted, for a place outside this server. If anything fails, the copies from before stay as they are. **Not decided yet: where it goes, and who is told when a night is missing** (P7-06).

**Is the copy worth anything?** Try it before the opening, and then twice a year, in the address to test on:

```bash
cd /srv/shop-test && docker compose stop app
openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -pass file:$HOME/backup-key -in <away.tar.enc> \
  | docker compose run --rm -T backup tar -x -C /backups
docker compose run --rm restore <the folder that is new in backups>
docker compose exec db psql -U shop shop-test -c 'SELECT count(*), max("placedAt") FROM "Order"'
```

**Never start the app of the address to test on with the data of the real shop.** It would work through the orders like the real one: cancel what is not paid, and write emails to real customers. So when the numbers are right, take everything away again, **in this folder and nowhere else**, and begin anew with `migrate` (`OWNER_PASSWORD` in `.env` again) and the samples:

```bash
cd /srv/shop-test
docker compose run --rm --no-deps backup rm -rf /backups/<that folder>
docker compose -p shop-test down --volumes   # deletes database and photos of shop-test
```

## Opening day

In the `Caddyfile` the line `import locked` goes from the part of the shop. **In the repository, as a commit,** never on the server: otherwise the next release stumbles over it, or brings the password back. Then `git checkout` of that commit in `/srv/shop-live`, and Caddy reads it as above. The address to test on keeps its password for good.

## Once a month

Ubuntu updates itself, what runs in Docker does not. In `/srv/shop-live` the door to the internet:

```bash
docker compose --env-file .env.caddy -f compose.caddy.yaml pull
docker compose --env-file .env.caddy -f compose.caddy.yaml up -d
```

And the database, at a quiet hour, first in `/srv/shop-test` and **right after it** in `/srv/shop-live`. Both use the same image: if you wait, the next backup or release exchanges the real one, at a moment nobody has chosen. The shop has no data for some seconds.

```bash
docker compose run --rm --no-deps backup
docker compose pull db && docker compose up -d --no-deps --wait db
```

## Another database, later

`DATABASE_URL` leads to it and `COMPOSE_PROFILES` is empty. Nothing else changes. Move with `backup` and `restore`: both use only the address in `.env`. The versions have to fit: the image of `backup` needs the major version of the database, 18 today.
