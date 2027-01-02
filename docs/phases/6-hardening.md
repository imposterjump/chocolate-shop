# Phase 6: Hardening

**Goal:** proof instead of belief. Nothing new is built, everything is measured, broken on purpose, and tidied up.
**Read first:** [REQUIREMENTS 5](../REQUIREMENTS.md#5-non-functional-requirements), [ARCHITECTURE](../ARCHITECTURE.md) 15, 16, 19, 20, and "Not checked yet" in [PROGRESS](../PROGRESS.md).
**Way of working:** every task ends with a **protocol in PROGRESS**: what was measured, with what, the result, what was changed. A number without its circumstances does not count.

**Contents:** [What depends on the look](#what-depends-on-the-look) · [Tasks](#tasks) · [Security](#security) · [Gate 6](#gate-6) · [Traps](#traps)

---

## What depends on the look

The look will change after Phase 7 ([HANDOFF](../HANDOFF.md#the-look-will-change)). So measure and repair what will last, and do not polish what will go.

| Task | Now | Once more with the new look |
|---|---|---|
| P6-01, P6-03, P6-06, P6-09 | Completely, nothing in them depends on the look | – |
| P6-02 | Script, photos, answers of the server, and the numbers of today as a comparison | The home stage: movement, warmth, battery |
| P6-04 | Keyboard, screen reader, names of the fields, 400% zoom, reduced motion | Contrast, and whatever moves |
| P6-05 | Completely. A layout that breaks is a fault and is repaired | `npm run test:layout` |
| P6-07 | The texts. They stay | – |
| P6-08 | The whole text, with the places for the pictures marked | The pictures |

---

## Tasks

### P6-01 · Many people at once, two copies of the app

1. Fill the database with `scripts/fill.ts` (50,000 orders).
2. `npm run test:load`: 200 people looking around for 5 minutes, 500 orders in 5 minutes (by script on the same database, as in P3A-07), one owner working in the admin meanwhile. Target: 95% under 500 ms, no lost order, memory stays level.
3. **Two copies:** start a second app container from the same image on port 3001 with the same `.env`. Put visitors on both. Sign in on one, work on the other. Run T1 from **two processes at the same time**, and one order in the browser on each port. The minute timer runs in both: no order expires twice.
4. Query log: every page with a fixed number of questions, none in a loop, none that reads a whole table without a reason (`EXPLAIN`). *The first version said "no page above eight". Measured on 2027-01-02: 2 to 28, because Prisma asks once for every kind of row it brings along. Each takes under a millisecond, the shop answers in 8 to 23 ms, so the number stays as it is.*
5. The database accepts connections and never answers: pages and `/api/health` waited for ever. Time limits in `server/db.ts`, tried with a rush beside them, whose waiting must not become an error.
6. Slow query? First an index, then a better query, a cache last.

**If the target is missed:** write down where the time goes before changing anything.

### P6-02 · Speed on a real phone

`npm run test:speed` (phone, slow 4G, slowed down with the values of Lighthouse, nothing to install) for home, list, item, cart, checkout: largest content under 2.5 s, layout shift under 0.1. Script on arrival under 200 KB for home and item. Photos under 200 KB on a phone. Five minutes on the home stage of a mid-range phone: smooth, not hot, battery loss written down. No work while the stage is out of view (performance panel).

### P6-03 · Security

1. `/security-review` over the whole repository, then every row of the tables "Security" in all phase files: is the protection there, and which test proves it?
2. **Try it like an attacker,** only against the own local copy:
   - call every action and every address without session, as customer, as staff,
   - change ids, tokens, prices, quantities (−1, 0, 51, 1e9, text), dates,
   - send 5 MB of JSON, 1,000 lines, broken JSON, wrong content types,
   - `?next=` with foreign addresses, names with HTML, files that are not pictures,
   - password guessing, code guessing, 100 orders with changing phones from one address.
3. Headers: policy, `nosniff`, `frame-ancestors`, HSTS in production, no `X-Powered-By`. Better Auth's cookies: `HttpOnly`, `Secure` in production, `SameSite=Lax`.
4. `npm audit`, secrets in the repository (`git log -p | grep` for typical patterns), `.env` not in the image, logs of a full test run without names, phones, emails.
5. What happens when `BETTER_AUTH_SECRET` is changed: everybody is signed out, nothing breaks.

### P6-04 · Usable by everyone

1. axe on every page, both modes, both languages: nothing serious.
2. The whole purchase with the keyboard only, in both languages. Focus always visible, never lost.
3. The whole purchase with a screen reader: NVDA on Windows (a download: ask first), VoiceOver on the iPhone. The boxes must not chatter, prices must be read as "AED 165", errors must be heard.
4. 400% zoom, large text on the phone, high contrast mode, reduced motion, reduced transparency.

### P6-05 · Other browsers, and everything switched off once

1. Firefox and, if allowed in Phase 1, WebKit in Playwright. Safari on a real iPhone, Chrome and Samsung Internet on a real Android, each once through a whole order. The app inside Instagram.
2. Switch off one after the other and order all the same: WebGL · JavaScript (looking around must work) · `localStorage` · notifications · mail server · internet for 20 seconds in the middle of the checkout · database for 20 seconds (error page, then everything is back) · the app in the middle of an order (`docker kill`).
3. All 13 sizes of `test:layout`, phones on their side.

### P6-06 · Backup and restore

`scripts/backup.sh` (`pg_dump -Fc`, photo folder, `backups/<date>/`, keeps 14) and `scripts/restore.sh <folder>` (asks for the name of the database before overwriting), both as services in `compose.yaml`. Shell and not Node.js, as it was planned: a server has Docker and nothing else, and with a managed database there is no container of ours to run `pg_dump` in. **Restore into a second, empty database and compare**: number of rows per table, one order in every detail, one photo. **Then start the app with this second database, by changing `DATABASE_URL` alone**, and place an order: that is the move to another server the client wants to be able to make. The protocol says how long it took.

### P6-07 · The Arabic is read aloud

A native speaker reads every page, every error and every email aloud, on a phone. Not only mistakes: does it sound like this shop? Changes go into `messages/ar`, the words into the list in [PAGES](../PAGES.md#words-we-use). Without such a person the task stays `[!]` and is said at the gate. **An agent cannot tick this off.**

### P6-08 · Guide for the owner

`docs/OWNER-GUIDE.md`, plain words, Arabic and English, with pictures from the running shop: a new chocolate from photo to landing page · replace one photo · change price and stock · what to do when an order arrives, and when somebody comes to pick one up · go back a step, cancel, give money back · an email that never arrives because its address does not exist: call, correct it, "Send again" · why one person can be two clients (Apple hides the address) · pause the shop, closed days, hours ahead, open and close branches · codes · team · read the figures (an order that is cancelled later disappears from the day on which it was placed) · export, and that its column "Sales" is the sum of the dashboard · take photos ([DESIGN, photo guide](../DESIGN.md#photo-guide-for-the-owner)) · what to do when something is broken. At most ten pages. Ask one person who did not build it to add a chocolate with it.

### P6-09 · Tidy up

1. The reviewer looks at the whole repository with one question: **what can go?** Unused files, exports, texts (`rg` for every key), packages, comments, duplicate parts.
2. Files above 200 lines: is it one topic?
3. A new person reads ARCHITECTURE 1 to 7 and the code of `placeOrder`: does it match?
4. `docs/reference` and `docs/design` keep only what is still needed.

**Commit:** `P6-09 tidy up`

### P6-10 · Phase review, security review, gate 6, hand over

Reviewer on the phase, gate, `git tag phase-6`, `HANDOFF.md`. Stop.

---

## Security

This phase is the proof for the tables of all other phases. New threats found here get a row in [ARCHITECTURE 15](../ARCHITECTURE.md#15-security) and a test.

## Gate 6

The client gets one page with: numbers against targets, what was tried to break the shop and what happened, what is still open. Nothing on it is rounded up.

## Traps

- A load test on the same PC measures the PC too. Write down processor and memory.
- `npm audit fix --force` installs Prisma 8. Never.
- Do not weaken a test to make it green. A target that cannot be met is told to the client.
