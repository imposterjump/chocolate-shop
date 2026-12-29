# Handoff

The state right now, for whoever continues. **Brought up to date with every task** and rewritten at the end of every session, never just extended. History is in [PROGRESS.md](PROGRESS.md).

*Last update: 2026-12-29, after P1-14.*

---

## Where we are

**The client said on 2026-12-28: go on with the next phase, Docker comes later.** So Phase 0 keeps an open end, and Phase 1 is built with a [stand-in database](#without-docker).

| Done and committed | Waits for Docker |
|---|---|
| P0-02 repository · P0-03 starter in the project root · P0-04 `.env` · P0-06 helpers for money, phones, dates and CSV · P0-07 results, types and limits · P0-08 photo service · P0-09 sample chocolates · P0-10 list of the six · P0-14 one box of 15, pickup and 24 hours in the data · P0-12, second half: the two old skills | P0-05 with the real PostgreSQL 18 and the mail catcher · P0-11 the app in Docker · P0-12, first half: the reviewer on the whole phase · P0-13 gate 0 |

**Phase 1 has begun.** Done: P1-01 first parts (button, links, price, photo, note, loading, empty) · P1-02 choosing and typing (field, rows and cells to choose from, quantity, fold, switch) · P1-03 dialog, short message, bar at the lower edge · P1-04 the moving chocolate with its switch · P1-05 the stage with its piece and the slab of glass (`/en/style/stage`) · P1-06 the frame of the shop: header, phone menu, footer, language, light and dark · P1-07 from page to page: focus, the travelling piece, not found, error, offline · P1-08 the home page: four boxes that take turns · P1-09 the page of one chocolate: photos, price, the 24 hours · P1-10 the tools that measure layout, contrast and accessibility (`npm run test:layout`, `test:glass`, `shots`) · P1-11 the frame of the admin, to be seen on `/style/admin`; signing in comes with P2C-01 · P1-12 icon, home screen, pictures for shared links · P1-14 three loops over shop and admin, judged by somebody who did not build them ([UX-LOOPS](design/UX-LOOPS.md)): the shop has 35 of 40 points. **The frame of the admin has 29, below our 34.** What is missing comes with its pages, so it is scored again in P2-01 and P4-01.

**P1-13 is open: nothing was checked on a real phone.** It needs one iPhone and one Android phone of the client, the list of questions stands [in the task](phases/1-the-look.md#p1-13--real-phones).

**To look at:** `npm run dev`, then `localhost:3000/en/style` or `/ar/style`: every finished part of the design in every state, it grows with each task. `localhost:3000` shows the stage with the four boxes; the plain list below it is replaced by P2B-02.

| | |
|---|---|
| Rules for you | [CLAUDE.md](../CLAUDE.md) |
| **What changed last** | The client's message of 2026-12-28, see below. It is in all documents, in the database and in the types |
| All tasks in order, how to work, the reviewer | [PHASES.md](PHASES.md) |
| How to build each task, step by step | [phases/](phases/), now [1-the-look.md](phases/1-the-look.md) |
| The approved look | [design/preview.html](design/preview.html) |

**What the client wants, in their words:** *"production level … but with the most simple and clean architecture at the same time"* · *"very secure, and the edge cases should be covered, and it should be scalable"* · *"the most important thing for me is the mobile layout"* · *"simple, not too crowded and elegant"* · *"Everything will be containerized and pushed in a Docker container on a server."* · *"there should be a database that supports deploying on a server in case we wanted to switch"* · *"the most important users that will use the app is phone users, so make sure you handle that first and then all the other screens, this web app should work with all kind of devices and screens"*

### Three new rules, 2026-12-28

1. **All boxes have the same size, 15 pieces.** One price, one stock, nothing to choose (`BR-30`).
2. **Pickup at the branch, without a fee** (`BR-31`). The first question of the checkout, only when the owner has switched it on.
3. **Never earlier than 24 hours after ordering** (`BR-11`). Said on the chocolate's page and in the checkout, and checked by the server when the order is placed.

They stand in PRD, REQUIREMENTS, ARCHITECTURE, DESIGN, PAGES, all phase files and in the texts of both languages. P0-14 brought them into the database, the samples and the types. What a visitor sees of them comes with its page: price and 24 hours on the chocolate's page in P1-09, the earliest time in P2B-03, pickup and the choice of a time in P3B-02, the check by the server in P3A-02. The approved preview is older: it shows sizes, "as soon as possible" and only delivery. Take its look, not these contents ([PAGES, Not in the preview](PAGES.md#not-in-the-preview)).

---

## Next step

**[P1-15](phases/1-the-look.md#p1-15--phase-review-gate-1-hand-over)**, the end of [Phase 1](phases/1-the-look.md).

**As soon as the client says "Docker is ready"**, finish the task at hand, then:

1. **[P0-01](phases/0-foundation.md#p0-01--check-the-pc)** once more: `docker --version`, `docker compose version`, `docker run --rm hello-world`. The four ports were free on 2026-12-28.
2. **[P0-05](phases/0-foundation.md#p0-05--database-and-mail)**: `docker compose up -d`, `npm run db:deploy`, `npm run owner:ensure` twice, `npm run db:seed`, then the whole `npm run check` and `npm run test:e2e`. Everything has only run against the stand-in so far (PostgreSQL 17.5, one connection). If something is red now, look at that difference first.
3. Then P0-11, the first half of P0-12 and P0-13. At gate 0: show the result, stop, wait for the client's yes.

### Without Docker

The packages of `npm ci` contain a small PostgreSQL that runs in memory. Start two, in the background, from the project folder:

```bash
node node_modules/@electric-sql/pglite-socket/dist/scripts/server.js --port=5432 --max-connections=100  # for the app
node node_modules/@electric-sql/pglite-socket/dist/scripts/server.js --port=5433 --max-connections=100  # for the tests
npm run db:deploy && npm run owner:ensure && npm run db:seed                                            # everything is gone after a restart
DATABASE_URL="postgresql://shop:shop@localhost:5433/shop?sslmode=disable" npm run check                 # never without this address
```

- **It knows only one database and ignores names.** `npm run check` without the address above would empty the database of the app.
- `DATABASE_URL` in `.env` ends with `?sslmode=disable`, because it knows no encryption. Docker accepts that too, so it can stay.
- Never `npx prisma dev`: it downloads a package, even for `--help`.
- **Pages answer 500 with "Connection terminated unexpectedly":** a program that is killed instead of closed keeps its connections counted for ever, until no place is left. Start the stand-in and the three commands again. With places free, 300 pages at the same moment all arrived (2026-12-28).
- It works off one question after the other, so it proves nothing about several buyers at the same moment.

**Before each phase** tell the client its steps and what they will have afterwards, then begin. They asked for this on 2026-12-28.

---

## What the client allowed on 2026-12-28

1. A git repository in this folder.
2. `npm ci`, the packages of `package-lock.json`.
3. Downloading the Docker images `postgres:18-alpine`, `axllent/mailpit:v1.35.1`, `node:26-alpine`, `hello-world`.
4. Adapting the two skills `code-review` and `update-docs`. Done.

**On 2026-12-29 they added:** *"after u finish phase 1 make an automated test and if it passes everything push … make a new public one if u cant just push locally or save and then start with phase 2 and i will test manually later."* So, once, at the end of Phase 1:

1. Every automated test must be green. Until then nothing is uploaded.
2. A **new public repository** on GitHub. If that does not work, a branch on this PC. How: [P1-15](phases/1-the-look.md#p1-15--phase-review-gate-1-hand-over).
3. **Phase 2 begins at once.** Gate 1 does not wait, they look at it by hand later. All other gates still wait.

**Ask before anything else** that installs, downloads, deletes, costs money or goes online.

---

## Decided. Do not ask, do not change

- The look in both modes. Pages can become simpler, not different. The client said *"there is still some things that will need to be removed"*: ask at gate 1 what.
- Six items, each a box of 15 pieces. Four of them take turns on the landing page. No sizes, no categories, no search.
- Delivery or pickup without a fee, never earlier than 24 hours after ordering.
- The cart: rows and one total.
- The technology and its exact versions. The order of the tasks. The reviewer after every task, one or two rounds.
- All rules in [REQUIREMENTS 2](REQUIREMENTS.md#2-business-rules), also those marked as assumptions.
- **Commits belong to the client alone**, no AI tool is named anywhere in them. The rule is in [CLAUDE.md](../CLAUDE.md#how-a-task-goes), name and email are set in this repository.

---

## Open questions for the client

None of them stops Phase 0, 1 or 2. The first two were asked on 2026-12-28. **Ask again when Phase 3 begins,** together with 3 to 5. No answer: build what stands in REQUIREMENTS.

| # | Question | Our suggestion | Needed before |
|--:|---|---|---|
| 1 | Is there one branch for pickup, or several? | One. Built for one, several would be more work | Phase 3 |
| 2 | May a pickup be earlier than 24 hours after ordering? | 24 hours like a delivery, until they say otherwise. It is one number in the settings | Phase 3 |
| 3 | A discount code reduces the chocolates, not the 30 AED for delivery. Good? | Yes | Phase 3 |
| 4 | Customers can cancel by themselves until preparation starts. Good? | Yes | Phase 3 |
| 5 | The address of the branch in both languages. Can people come at the same times as the deliveries, 10 am to 10 pm? | An invented address until then, and yes | Phase 4 |
| 6 | Google sign-in details (steps in [P4A-01](phases/4-people-and-messages.md#p4a-01--google-apple-and-the-demonstration-sign-in)) | | Phase 4 |
| 7 | Before cards work, a gift can only be paid in cash by the person who receives it. Allow that? | Allow it and say so clearly | Phase 7 |
| 8 | The real name, logo, six items and photos. An open box must show its 15 pieces, our samples show 9 | Placeholders until then | Phase 7 |
| 9 | May the test browser WebKit be downloaded (about 100 MB, free, only for tests)? It uses the engine of Safari on the iPhone. Asked on 2026-12-28 | Yes. Until then the tests run in Edge only | Phase 6 |

Everything we need and when: [PRD 8](PRD.md#8-what-we-need-from-the-client).

### About the look, when the client has seen Phase 1

Is this what you approved, and what can we still take away? Nothing waits for these answers. Before Phase 3 they save work, because its pages use the same parts.

| # | On the page now | The question | Our suggestion |
|--:|---|---|---|
| 1 | The first screen shows a box, its name and its price. That we deliver, and where, comes further down with Phase 2 | Is one short line missing there? | Leave it calm. The page of every chocolate already says that we deliver and how long it takes |
| 2 | Very bright or very dark liquid makes the slab of glass nearly disappear for a moment | Fine, or a little more edge? | Fine. The words on it stay readable at every moment, that is measured |
| 3 | The names of the four boxes stand above their lines only on wide screens. A phone shows only the lines | Fine? | Yes. The name of the box that stands there is written large |
| 4 | An open phone menu lies over the box, which shines through the glass | Should the box step back too? | Leave it |
| 5 | "Not found" is a plain page | Or a stage with a chocolate? | Plain. Hardly anybody sees it |
| 6 | A shared link shows a chocolate on a calm ground in its colours, not the name of the shop | Fine? | Yes. WhatsApp writes the name beside it |
| 7 | To take away, if anything: the name of the shop in the footer, the reference number on the error page | One of them? | The name can go. With the number we find the error in the log |

---

## For the client: install Docker

Docker is the box the shop runs in, here and later on the server. It needs one feature of Windows (WSL) and one program. This PC fulfils all requirements.

1. Right-click the Start button, choose **Terminal (Admin)**, confirm with Yes.
2. Type this and press Enter: `wsl --install --no-distribution`
3. **Restart the PC.**
4. Open the folder **Downloads → Docker Desktop** and run **Docker Desktop Installer.exe**. It was downloaded from docker.com on 2026-12-28 and its signature was checked. Keep every suggested option.
5. Start Docker Desktop and accept its terms. An account is not needed, choose "Skip". Wait until it says that the engine is running.
6. The restart closes the session. Start a new one in this folder and write: **"Docker is ready. Read docs/HANDOFF.md and go on with Phase 0."** The agent checks the rest.

Docker Desktop is free for companies with fewer than 250 employees **and** less than 10 million US dollars of yearly revenue ([terms](https://docs.docker.com/subscription/desktop-license/)).

---

## How to look at the preview

Open `docs/design/preview.html` by double-click (the fonts need internet) and make the window as narrow as a phone. The strip at the top changes page, language, light and dark. A whole order can be tapped through; the codes `WELCOME10` and `EVENING25` work.

Every view has an address: `preview.html#scene=checkout&lang=ar&theme=dark&bare=1`. Scene names are in the [map of PAGES](PAGES.md#2-map). More switches: `pane=first|home|back|prep|open`, `id=evening|rose|garden|saffron|raspberry|pistachio`, `feat=0` to `3`, `full=1`, `gift=1`, `table=1`, `nav=1`, `at=20` (movement frozen at second 20). **Look at 390 × 664 first**, never at 390 × 844: that is the glass of a phone, not what its browser shows.

---

## Good to know

- **What is proven and what is not:** [PROGRESS, "Not checked yet"](PROGRESS.md#not-checked-yet). The largest unknowns are Docker and real phones, above all Safari on an iPhone. Both come early on purpose.
- The preview shows how it looks and moves, PAGES says what is on a page. The differences are [listed there](PAGES.md#not-in-the-preview).
- **The reviewer** is loaded when a session starts. If `code-reviewer` is not in your list of agents, start a general agent that follows its file, see the last line of [PHASES, The reviewer](PHASES.md#the-reviewer). That worked for P0-06 and P0-07, since P0-08 the agent itself is there.
- **Join commands with care:** `check && git add -A; git commit` commits even when the check fails. It happened once. Use `&&` up to the end.
- **Stopping the app on Windows:** ending the shell that runs `npm run dev` can leave its child on port 3000. It still answers, but every page that is not built yet becomes a 500 ("worker exited with code 3221225794"), and `npm run test:e2e` then tests that instead of the finished build. Find out who listens on port 3000 and stop that process.
- Git Bash does not hand `TZ=America/New_York` or a path like `/app` to Windows programs unchanged. PowerShell does.
- `npm run db:reset` deletes everything in the local database. Prisma asks an agent for the client's yes each time. You hardly ever need it.
- Check the documents after changing them: `node docs/reference/check-docs.mjs`.
