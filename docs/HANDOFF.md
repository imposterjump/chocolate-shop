# Handoff

The state right now, for whoever continues. **Brought up to date with every task** and rewritten at the end of every session, never just extended. History is in [PROGRESS.md](PROGRESS.md).

*Last update: 2026-12-28, in the middle of Phase 0. Everything that needs no Docker is done.*

---

## Where we are

**Phase 0 waits for one thing: Docker on this PC.** Only the client can install it, see [below](#for-the-client-install-docker).

| Done and committed | Waits for Docker |
|---|---|
| P0-02 repository · P0-03 starter in the project root · P0-04 `.env` · P0-06 helpers for money, phones, dates and CSV · P0-07 results, types and limits · P0-12, second half: the two old skills | P0-05 database and mail · P0-08 photos · P0-09 sample data · P0-10 the list of six · P0-11 the app in Docker · P0-12, first half: the reviewer on the whole phase · P0-13 gate 0 |

There is no page to look at yet, only a placeholder. The code so far is in `src/lib` (new) and in what the starter brought: settings, languages, sign-in, database schema, all texts, colours.

| | |
|---|---|
| Rules for you | [CLAUDE.md](../CLAUDE.md) |
| All tasks in order, how to work, the reviewer | [PHASES.md](PHASES.md) |
| How to build each task, step by step | [phases/](phases/), now [0-foundation.md](phases/0-foundation.md) |
| The approved look | [design/preview.html](design/preview.html) |

**What the client wants, in their words:** *"production level … but with the most simple and clean architecture at the same time"* · *"very secure, and the edge cases should be covered, and it should be scalable"* · *"the most important thing for me is the mobile layout"* · *"simple, not too crowded and elegant"* · *"Everything will be containerized and pushed in a Docker container on a server."*

---

## Next step

As soon as the client says "Docker is ready":

1. **[P0-01](phases/0-foundation.md#p0-01--check-the-pc)** once more: `docker --version`, `docker compose version`, `docker run --rm hello-world`. The four ports were free on 2026-12-28.
2. **[P0-05](phases/0-foundation.md#p0-05--database-and-mail)**: `docker compose up -d`, `npm run db:deploy`, `npm run owner:ensure` twice, then the whole `npm run check`. Expected: **185 tests**, 178 without a database and 7 with one. These 7 have never run on this PC, and all tests now run in New York time (`vitest.config.ts`): if one of the 7 fails, look there first.
3. Then P0-08, P0-09, P0-10, P0-11, the first half of P0-12 and P0-13, one after the other. At gate 0: show the result, stop, wait for the client's yes.

Until P0-05 is done, "check is green" means everything in `npm run check`, but with `vitest run --project unit` at the end.

**Before each phase** tell the client its steps and what they will have afterwards, then begin. They asked for this on 2026-12-28.

---

## What the client allowed on 2026-12-28

1. A git repository in this folder. **Nothing is uploaded** until they name the GitHub repository.
2. `npm ci`, the packages of `package-lock.json`.
3. Downloading the Docker images `postgres:18-alpine`, `axllent/mailpit:v1.35.1`, `node:26-alpine`, `hello-world`.
4. Adapting the two skills `code-review` and `update-docs`. Done.

**Ask before anything else** that installs, downloads, deletes, costs money or goes online.

---

## Decided. Do not ask, do not change

- The look in both modes. Pages can become simpler, not different. The client said *"there is still some things that will need to be removed"*: ask at gate 1 what.
- Six items: four boxes that take turns on the landing page, two small packs. No categories, no search.
- The cart: rows and one total.
- The technology and its exact versions. The order of the tasks. The reviewer after every task, one or two rounds.
- All rules in [REQUIREMENTS 2](REQUIREMENTS.md#2-business-rules), also those marked as assumptions.
- **Commits belong to the client alone**, no AI tool is named anywhere in them. The rule is in [CLAUDE.md](../CLAUDE.md#how-a-task-goes), name and email are set in this repository.

---

## Open questions for the client

None of them stops Phase 0, 1 or 2. **Ask the first three when Phase 3 begins.** No answer: build what stands in REQUIREMENTS.

| # | Question | Our suggestion | Needed before |
|--:|---|---|---|
| 1 | A box counts as one item, so a box for 240 pays for delivery while four small packs for 216 do not. Should an order from 200 AED travel for free too? | Yes, add it. **Not built until they say yes** | Phase 3 |
| 2 | A discount code reduces the chocolates, not the 30 AED for delivery. Good? | Yes | Phase 3 |
| 3 | Customers can cancel by themselves until preparation starts. Good? | Yes | Phase 3 |
| 4 | Google sign-in details (steps in [P4A-01](phases/4-people-and-messages.md#p4a-01--google-apple-and-the-demonstration-sign-in)) | | Phase 4 |
| 5 | Before cards work, a gift can only be paid in cash by the person who receives it. Allow that? | Allow it and say so clearly | Phase 7 |
| 6 | The real name, logo, six items and photos | Placeholders until then | Phase 7 |
| 7 | The address of the GitHub repository, and whether it is private. `CLAUDE.md` and the folder `.claude` are part of the project, so everybody who can open the repository sees them. Keep them in, or leave them out? | Private, and keep them in: the next agent needs them | Before the first upload |

Everything we need and when: [PRD 8](PRD.md#8-what-we-need-from-the-client).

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
- **The reviewer** is loaded when a session starts. If `code-reviewer` is not in your list of agents, start a general agent that follows its file, see the last line of [PHASES, The reviewer](PHASES.md#the-reviewer). That worked for P0-06 and P0-07.
- **Join commands with care:** `check && git add -A; git commit` commits even when the check fails. It happened once. Use `&&` up to the end.
- Git Bash does not hand `TZ=America/New_York` or a path like `/app` to Windows programs unchanged. PowerShell does.
- `npm run db:reset` deletes everything in the local database. Prisma asks an agent for the client's yes each time. You hardly ever need it.
- Check the documents after changing them: `node docs/reference/check-docs.mjs`.
