# Phase 0: Foundation

**Goal:** a small app that runs, with everything the later phases stand on. No design yet.
**Afterwards one can see:** `/en` and `/ar` list the six chocolates with photo, name and price from the database, once with `npm run dev` and once from Docker.
**Read first:** [CLAUDE.md](../../CLAUDE.md), [PHASES, How to work](../PHASES.md#how-to-work), [ARCHITECTURE](../ARCHITECTURE.md) sections 2 to 6, 10, 17, 18, 21.
**The starter** was the tested configuration in `docs/reference/starter`. P0-03 moved it into the project root, the old copy lives in the first commit: 77 tests and 4 browser tests passed with it on 2026-12-28. This phase connects and extends. **It does not invent.** If something from the starter fails, look first for a difference in your steps.

**Contents:** [Tasks](#tasks) · [Edge cases](#edge-cases) · [Security](#security) · [Ready for many](#ready-for-many) · [Gate 0](#gate-0) · [Traps](#traps)

---

## Tasks

### P0-01 · Check the PC

Nothing is installed by the agent here. Steps for the client: [HANDOFF, install Docker](../HANDOFF.md#for-the-client-install-docker).

| Command | Expected |
|---|---|
| `node -v` | `v26` or newer |
| `docker --version` and `docker compose version` | both answer |
| `docker run --rm hello-world` | "Hello from Docker!" (downloads a tiny image, covered by the client's yes) |
| `Get-NetTCPConnection -State Listen -LocalPort 3000,5432,8025,1025` in PowerShell | nothing found: the ports are free |

**If Docker is missing:** mark `[!]`, tell the client, and do meanwhile P0-02 to P0-04, P0-06 and P0-07. They need no database. For P0-08 to P0-10 and the pages of Phase 1 the stand-in database is enough, see [HANDOFF, Without Docker](../HANDOFF.md#without-docker). P0-05 runs everything once more against the real one.
**If port 5432 is taken:** change the left number in `compose.yaml` (`127.0.0.1:5433:5432`) and the port in `.env`. Never stop a program that is not ours.

### P0-02 · Version control

Only after the client said yes to a repository in this folder.

1. Copy **only** `.gitignore` and `.gitattributes` from the starter to the project root. This comes first, otherwise files of Visual Studio (`.vs`) get in.
2. `git init -b main`
3. `git status --short` must not show `.vs`, `.env`, `node_modules`, `uploads`.
4. `git add -A && git commit -m "Plan, design preview and tested starter"`

`.agent` and `.claude` belong to the client and are committed as they are. Nothing is pushed anywhere, there is no remote.
**Name and email** for the commit: use what git already knows on this PC. If git asks, ask the client which name should appear.

### P0-03 · Move the starter into the project

1. `cp -r docs/reference/starter/. .` The dot at the end takes hidden files along.
2. Compare: `diff -rq docs/reference/starter .` may only list files that exist **only** in the root.
3. Remove the copy: `git rm -r -q --cached docs/reference/starter`, then delete the folder. It is our own and lives in the first commit.
4. `npm ci`. It prints that install scripts of some packages were not run. That is fine.
5. In `package.json` extend `check`: put `node docs/reference/check-docs.mjs && ` directly before `vitest run`.
6. Run `node docs/reference/check-docs.mjs`. It lists every link that still points into the deleted folder. Point them to the new place, for example `reference/starter/prisma/schema.prisma` in ARCHITECTURE becomes `../prisma/schema.prisma`. Correct the sentences that speak of "the starter" where they would confuse.
7. `npm run test:unit` passes. It needs no database. In `CLAUDE.md` update "State".

**Commit:** `P0-03 starter moved into the project`

### P0-04 · Settings

1. `cp .env.example .env`
2. Create two secrets without printing them: a small command writes them straight into the file.
   ```bash
   node -e "const fs=require('fs'),c=require('crypto');let s=fs.readFileSync('.env','utf8');s=s.replace(/^BETTER_AUTH_SECRET=$/m,'BETTER_AUTH_SECRET='+c.randomBytes(32).toString('base64')).replace(/^OWNER_EMAIL=$/m,'OWNER_EMAIL=owner@example.com').replace(/^OWNER_PASSWORD=$/m,'OWNER_PASSWORD='+c.randomBytes(12).toString('base64url'));fs.writeFileSync('.env',s)"
   ```
3. Tell the client that the local test login stands in `.env`. **Never write a secret or password into chat, documents, logs or commits.**
4. `git status` must not show `.env`.

Notifications (`VAPID_*`), Google and Apple stay empty until Phase 4.

### P0-05 · Database and mail

1. `docker compose up -d`, then `docker compose ps`: `db` is healthy, `mail` runs. `localhost:8025` shows an empty inbox.
2. `npm run db:deploy`: both migrations applied.
3. `npm run owner:ensure`: "Owner created." A second run says "There is an owner already."
4. `npm run check`: everything green, now against the real PostgreSQL.
5. `npm run test:e2e`: all browser tests pass. It builds and starts the app by itself.
6. `npm run dev`: `localhost:3000` leads to `/en`, `/ar` is right-to-left.

7. The stand-in is no longer needed: delete `scripts/stand-in-db.mjs`, `tests/integration/stand-in.ts` and the three `skip` lines that ask `isStandIn`, then "Without Docker" in HANDOFF. The three tests of parallel saving run for the first time.

If the tests were green with the rehearsal database but are red here, compare the version of PostgreSQL first (`select version()` must say 18).

**Commit:** `P0-05 runs against PostgreSQL in Docker`

### P0-06 · Small helpers with tests

All in `src/lib`, each a file with a few plain functions, each with `tests/unit/<name>.test.ts`. No classes, no package. The texts for times already exist in `messages/*/common.json` under `when`.

**`money.ts`**

| Function | Examples that must be tests |
|---|---|
| `showMoney(fils: number): string` | `16500` → `165` · `21275` → `212.75` · `5450` → `54.50` · `123450` → `1,234.50` · `0` → `0` |
| `readMoney(text: string): number \| null` | `165` → 16500 · `165.5` → 16550 · `١٦٥٫٥` → 16550 · `1,234` → 123400 · empty, `abc`, `-5`, `1.999` → null |
| `isCoin(fils: number): boolean` (`BR-01`) | 16525 true · 16510 false · 0 true |

Never calculate with decimals: `readMoney` splits the text at the point and joins whole numbers.

**`digits.ts`** · `latinDigits(text)`: `٠١٢٣٤٥٦٧٨٩` and `۰۱۲۳۴۵۶۷۸۹` to `0-9`, `٫` to `.`, `٬` removed.

**`phone.ts`**

| Function | Examples |
|---|---|
| `readPhone(text): string \| null` | `050 123 4567`, `501234567`, `971501234567`, `00971 50 123 4567`, `+971-50-123-4567`, `٠٥٠١٢٣٤٥٦٧` → `+971501234567` · `+44 7911 123456` → `+447911123456` · `12345`, `+971 4 123`, empty → null |
| `isUaeMobile(phone): boolean` (`BR-14`) | `/^\+9715\d{8}$/` |
| `showPhone(phone): string` | `+971501234567` → `+971 50 123 4567`, foreign numbers unchanged |

Foreign numbers need a `+` or `00` and 8 to 15 digits. A number that starts with 971 but lacks digits or has a zero too many is refused, it is not foreign. The `(0)` in `+44 (0)7911 123456` is left out. Remove spaces, dashes, brackets and invisible direction marks (U+200E, U+200F, U+202A to U+202E) first: they come along when a number is copied from WhatsApp.

**`dates.ts`** · Dubai is UTC+4 all year (`BR-24`), so there is no date package.

```ts
export const dubaiDay = (at: Date): string            // '2026-12-28'
export const dubaiMinute = (at: Date): number         // minutes after midnight, 0 to 1439
export const atDubai = (day: string, minute: number): Date
export const addDays = (day: string, n: number): string
export const weekday = (day: string): number          // 0 = Monday, for the calendar
export const dayToDb = (day: string): Date            // for @db.Date columns: midnight UTC of that day
export const dayFromDb = (date: Date): string
export const showClock = (minute: number, locale): string   // 970 → '4:10 pm' / '4:10 م', 960 → '4 pm' / '4 م'
export const showDay = (day: string, locale, now: Date): string   // '28 December' / '28 ديسمبر', with the year only if it is not this year. It is told what now is, otherwise it could not be tested
```

Must be tests: 2026-12-31 20:30 UTC is 2027-01-01 in Dubai · 2026-12-28 19:59:59 UTC is still the 28th, 20:00:00 is the 29th · 28 February 2027 plus 1 · `dayFromDb(dayToDb(x)) === x` · `showClock(0)` is `12 am`, `showClock(720)` is `12 pm`.
Use `Intl.DateTimeFormat` with `timeZone: 'UTC'` on already shifted dates and `numberingSystem: 'latn'`. Do not rely on the time zone of the computer: `vitest.config.ts` runs all tests in New York, so that a mistake shows on a PC in Dubai too.

**`when.ts`** · one function that says a time in words, for a delivery and for a pickup, used by item, checkout, order, admin and emails:
```ts
whenText(t: Translator, locale, time: { from: Date; until: Date }, now: Date): string
```
"tomorrow between 4 pm and 7 pm", "on 2 January between 10 am and 1 pm", from `common.when`.

**`slug.ts`** · `slugify('Pistachio & orange blossom')` → `pistachio-orange-blossom`. Only `a-z 0-9 -`, at most 60 characters. Without any Latin letter: `item`.

**`csv.ts`** · `toCsv(rows: (string | number | null)[][]): string`: byte order mark, comma, CRLF, quotes doubled. A **text** that starts with `=`, `+`, `-`, `@`, tab or carriage return gets a leading apostrophe (numbers do not).

**Commit:** `P0-06 helpers for money, phones, dates and CSV (BR-01, 14, 24)`

### P0-07 · Contracts

1. `src/lib/result.ts` exactly as in [ARCHITECTURE 5, rule 7](../ARCHITECTURE.md#5-code-rules). `ErrorCode` comes from the keys of `messages/en/errors.json`. Tests: `settle` turns a `Refusal` into `{ ok: false }`, and lets every other error through.
2. `src/lib/types.ts` with the types under [Contracts](../ARCHITECTURE.md#contracts). The enums come from `@/generated/prisma/enums`, which the browser may load, never from `.../client`.
3. `src/lib/limits.ts`, the only place for these numbers:

   | Name | Value | Rule |
   |---|---|---|
   | `PIECES_PER_BOX` | 15 | BR-30 |
   | `MAX_QUANTITY` | 50 | BR-13 |
   | `PLAQUE_MAX`, `CARD_TEXT_MAX` | 20, 200 | BR-12 |
   | `DAYS_AHEAD` | 30 | BR-11 |
   | `PAYMENT_MINUTES` | 30 | BR-08 |
   | `MAX_OPEN_CASH_ORDERS` | 3 | BR-25 |
   | `NEW_DAYS`, `MOST_ORDERED_DAYS` | 14, 30 | BR-20, 21 |
   | `STAGE_PLACES` | 4 | BR-17 |
   | `UPLOAD_MAX_BYTES` | 12 × 1024 × 1024 | 10.1 |
   | `PAGE_SIZE` | 50 | NFR-SCL-03 |
   | `MAX_LINES` | 30 | a cart from the browser |
   | `TEXT` | `{ name: 80, area: 80, line: 160, note: 300, itemName: 60, sentence: 120, alt: 160, about: 2000 }` | lengths for zod |

4. **No stubs** for the services of later phases. The signatures stand in ARCHITECTURE, and each task writes its own.

**Commit:** `P0-07 results, types and limits`

### P0-08 · Photo service and photo address

**Read:** [ARCHITECTURE 10](../ARCHITECTURE.md#10-photos).
**Files:** `src/server/storage.ts`, `src/server/services/photos.ts`, `src/app/media/[...key]/route.ts`, `tests/integration/photos.test.ts`.

1. **Storage** with the three functions of the interface in ARCHITECTURE 10.1. Local driver: files below `env.UPLOADS_DIR`. A key is a file, `/^products\/[a-z0-9]+\/\d+\.avif$/`, or for `remove` a folder, `/^products\/[a-z0-9]+$/`. `put` and `remove` throw on anything else, `get` answers `null`, because its key comes from an address. Write to a temporary name in the same folder and rename, so that nobody ever reads half a file.
2. **`savePhoto(db, file: Buffer): Promise<Result<PhotoRow>>`**
   1. Larger than `UPLOAD_MAX_BYTES` → `VALIDATION` with `field: 'size'`.
   2. `sharp(file, { limitInputPixels: 50_000_000, failOn: 'error' }).metadata()`; the format must be `jpeg`, `png` or `webp`, only one frame. Otherwise, and whenever sharp throws: `VALIDATION` with `field: 'file'`.
   3. Cut-out or not: `stats().isOpaque`. A cut-out goes through `frameCutout`. The version from the planning (`reference/frame-cutout.mjs`) cut the top off upright pieces and wide shadows at the edge, both are corrected in `services/photos.ts`.
   4. Sizes: cut-out 480, 960, 1600 square · others 480, 960, 1600, 2400 wide, never larger than the original, and refused with `field: 'file'` when they are more than three times as high as wide. `avif({ quality: 65, effort: 3 })`. sharp drops metadata by itself; do not call `withMetadata`.
   5. Blurred preview: WebP of 16 px on its longer side as a data address, at most 700 characters.
   6. The id is made first, `randomBytes(12).toString('hex')` (letters and digits only, the key allows no dashes). Row in `ProductImage` with this `id`, `productId: null`, `key: products/<id>`, `isCutout`, width and height of the largest file. Write the files first, then the row. If the row fails, remove the files. `PhotoRow` is Prisma's `ProductImage`.
3. **Photo address** `GET /media/products/<id>/<width>.avif`: 200 with `Content-Type: image/avif`, `Cache-Control: public, max-age=31536000, immutable`, `X-Content-Type-Options: nosniff`. Unknown or strange keys: 404 without a message. It streams, it does not load the whole file, opens it with the first read and closes it when the visitor leaves (ARCHITECTURE 10.1).
4. sharp uses all cores by default: `sharp.concurrency(1)`, otherwise an upload slows down the shop (ARCHITECTURE 10.1).

**Tests:** a cut-out PNG is framed (the solid part stands on 77% ± 1% of the height) · a normal JPEG stays as it is · a PNG with a fully opaque alpha channel counts as a normal photo · an empty transparent picture gives `VALIDATION` · a text file named `.png` gives `VALIDATION` · GPS data is gone · an upright iPhone photo (EXIF 6) is turned · `../../.env` as a key gives 404.
Make the test pictures with sharp inside the test. No binary files in the repository except the sample photos.

**Commit:** `P0-08 photo service (FR-AMN-09)`

### P0-09 · Sample data

**Read:** [ARCHITECTURE 21](../ARCHITECTURE.md#21-sample-data). The content is ready in `prisma/sample-data.ts`.

1. Copy the ten pictures named in `PHOTOS` from `docs/design/assets/` to `prisma/photos/`.
2. `prisma/seed.ts`:
   1. Refuse when `APP_ENV` is `production`.
   2. Items by `slug`: skip existing ones. Otherwise create with price and stock, `allergens`, `shelfLifeWeeks`, `isVisible: true`, `publishedAt` = now minus `daysOnline`, `createdAt` the same day (the grid sorts by it).
   3. Photos through `savePhoto`, then `productId`, `position`, `altEn`, `altAr`. The same picture used by two items is saved twice, each item owns its photos.
   4. A photo whose row exists but whose files are missing (`uploads` was deleted): delete the row and save the photo again. No second way of writing files.
   5. Codes by `code`, clients by `email` (name in their language), `EVENING25` on Omar's account.
   6. Three invented branches, if there is none yet (one address in the settings until P3A-00). They are not in `owner:ensure`: a real shop must never offer a pickup at an address that does not exist.
3. Run it twice. The second run changes nothing and says so.
4. **It works from an empty database:** create a second one (`docker compose exec db createdb -U shop shop_fresh`), run `db:deploy`, `owner:ensure` and `db:seed` with its `DATABASE_URL` and another `UPLOADS_DIR`, look at the counts, drop it again (`dropdb`, it is our own). Do not use `db:reset` for this: it deletes everything in the real one, and Prisma asks an agent for the client's yes each time.

**Commit:** `P0-09 sample chocolates`

### P0-10 · The list of six

1. `src/server/queries/items.ts`: replace `countItems` by `listItems()`: visible, not archived, by place then `createdAt`, with its cover.
2. `src/app/[locale]/(shop)/page.tsx`: heading, then one row each with picture (`<img>` with width and height), name in the page's language, its price. Plain HTML. Biome forbids `<img>` outside `Photo`: one `biome-ignore` with the reason "thrown away in Phase 1". **It is thrown away in Phase 1, so no styling and no components.**
3. The picture carries its description in the language of the page.

**Commit:** `P0-10 list of the six chocolates`

### P0-14 · One box of 15, pickup, 24 hours ahead

The client gave three new rules on 2026-12-28, after P0-10 and P1-05 were built: **every box has 15 pieces** (`BR-30`), **an order can be picked up at the branch without a fee** (`BR-31`), **nothing is delivered earlier than 24 hours after ordering** (`BR-11`). This task brings the foundation in line, so that no later task is built on the old one. It has the number after P0-13 and is done before Phase 1 goes on.

**Read:** [ARCHITECTURE 5, Contracts](../ARCHITECTURE.md#contracts), [6](../ARCHITECTURE.md#6-data-model), [7.3](../ARCHITECTURE.md#73-times-for-delivery-and-pickup), [21](../ARCHITECTURE.md#21-sample-data). **Files:** `prisma/schema.prisma`, a second migration, `prisma/{sample-data,seed}.ts`, `scripts/ensure-owner.ts`, `lib/{types,limits,when}.ts`, `server/queries/items.ts`, the list and `/style`

1. **`Product`** gets `priceFils` (0 = no price yet), `compareAtFils`, `stock` and `lowStockAt`. The table `ProductSize` and the three columns of a size in `OrderItem` go away.
2. **`DeliveryWindow` becomes `TimeWindow`**, because a pickup has the same times. **`Order`** gets `isPickup`, `dueFrom`, `dueUntil` and `windowId`; emirate, area and address may be empty. "As soon as possible" goes away with its type, its column and its setting.
3. **`StoreSettings`** gets `deliveryHoursAhead` and `pickupHoursAhead` (both 24), `offersPickup` (off) and `pickupAddressEn`, `pickupAddressAr`. `closedDates` becomes `closedDays`.
4. **A second migration**, never a changed first one. It carries no old sizes over: no database with data exists yet. It ends with four rules that Prisma cannot express, and the top of the schema lists them:

   | On | `CHECK` |
   |---|---|
   | `Product` | `stock >= 0` |
   | `Product` | visible only with a price above 0 |
   | `Order` | a pickup, or emirate, area and address are there |
   | `Order` | a pickup has no fee |
5. **Samples:** one price and one stock for each item as in ARCHITECTURE 21.
6. **Contracts** in `lib/types.ts`, `PIECES_PER_BOX` in `lib/limits.ts`, `whenText` with `from` and `until`.
7. **The list** shows one price. Texts that nobody uses any more leave `messages`.

**Edge cases:** both migrations on an empty database · seed and owner script twice · a branch address that somebody has typed stays when the seed runs again.
**Tests** (integration): each of the four rules refuses what it should and lets the rest through · the list without sizes. **Unit:** `whenText` for tomorrow, a later day, another year, and today from midnight on.
**Commit:** `P0-14 one box of 15, pickup and 24 hours in the data (BR-30, 31)`

### P0-11 · Docker for real

`Dockerfile` and `compose.yaml` are drafts, because Docker was missing when they were written. Make them work and remove the word "DRAFT". Change as little as possible.

| Prove | How |
|---|---|
| The whole system starts | Stop `npm run dev`. `docker compose --profile app up --build -d`. `docker compose ps`: app healthy. `localhost:3000/en` shows the same list **with the same photos** |
| Photos work on Alpine Linux | `docker compose exec app node -e "require('sharp')({create:{width:2400,height:3200,channels:3,background:'red'}}).avif().toBuffer().then(b=>console.log(b.length))"` prints a number |
| It does not run as root | `docker compose exec app id -u` prints `1000` |
| No secrets inside | `docker run --rm --entrypoint sh shop-app -c "ls -a /app"` shows no `.env` |
| It refuses bad settings | `docker compose run --rm -e BETTER_AUTH_SECRET= app` ends with a readable message, not with a running app |
| It comes back | `docker compose restart`, then restart Docker Desktop: healthy again, data and photos still there |
| Orderly stop | `docker compose stop app` takes less than 10 seconds |

Write into ARCHITECTURE 18 what was different from the draft.

**Commit:** `P0-11 runs in Docker (NFR-OPS-01, 02)`

### P0-12 · Reviewer tried out, two old skills adapted

1. **Try the reviewer:** start the agent `code-reviewer` with *"Review the whole of phase 0 so far. Nothing is tagged yet, compare with the first commit. Round 1."* Fix what it finds. If it misses something you know is weak, or complains about things the documents want, improve `.claude/agents/code-reviewer.md`.
2. **Only with the client's yes:** `.claude/skills/code-review` and `.claude/skills/update-docs` were written for another project (MongoDB, another delivery company, Egyptian pounds). `code-review` becomes three lines that point to the agent. `update-docs` keeps its idea and gets our files: marks in PHASES, one entry in PROGRESS, HANDOFF rewritten, ARCHITECTURE and DESIGN corrected where the code decided otherwise, then `check-docs`.
   Without a yes: leave both alone and never call them.

### P0-13 · Phase review, gate 0, hand over

Reviewer on the whole phase (compare with the first commit, there is no tag yet), the gate below, `git tag phase-0`, `HANDOFF.md` rewritten. Stop.

---

## Edge cases

| Situation | Expected | Proof |
|---|---|---|
| A setting is missing or unsafe | The process ends with a readable list | Docker table above |
| Database not there yet when the app starts | `/api/health` answers 503, the app recovers by itself | Stop `db`, look, start it |
| Arabic or Persian digits, copied invisible marks | Read correctly | Unit tests `digits`, `phone` |
| Midnight, end of the year, 29 February 2028 | Right Dubai day | Unit tests `dates` |
| The PC has another time zone | Same result | All tests run in New York (`vitest.config.ts`) |
| Broken, huge, animated or disguised picture | `VALIDATION`, nothing stored | Tests `photos` |
| A name without Latin letters | Address `item`, later `item-2` | Unit test `slug`, P2C-04 |
| Seed or owner script run twice | Nothing doubled | Run twice |

## Security

| Threat | Protection in this phase |
|---|---|
| Secrets in the repository or image | `.env` in `.gitignore` and `.dockerignore`, checked in P0-02 and P0-11 |
| Reading files outside the photo folder | Strict pattern for keys, test with `../` |
| Harmful pictures | Decoded, limited in pixels, written anew |
| Database open to the network | Compose binds to `127.0.0.1` only |

## Ready for many

Database client with one pool of 20 connections, kept once per process (`src/server/db.ts`). Photos stream and are cached for a year. An upload uses one processor core.

## Gate 0

1. `git clone` the project folder into an empty folder with a space in its name. Own database name and port in `.env`. Follow "Run it" in [CLAUDE.md](../../CLAUDE.md#run-it) **literally**: it works without any other knowledge. Delete the copy.
2. `npm run check` is green, the reviewer passed the phase.
3. The client sees the six chocolates in both languages, once with `npm run dev`, once from Docker.

## Traps

- The project folder has spaces in its name. Quote every path.
- Never run `create-next-app`, `npm update`, `npm audit fix --force`, or install with `@latest`.
- `server-only` breaks scripts that are started by hand. Start them through `package.json`.
- Visual Studio keeps files in `.vs` open. They cannot be copied and need not be.
- `npm run dev` and the app in Docker use the same port, database and photos. Only one at a time.
- `next build` needs the internet, because it downloads the fonts.
- Git Bash turns `/app` into a Windows path in `docker` commands. Put `MSYS_NO_PATHCONV=1` in front, or use PowerShell.
