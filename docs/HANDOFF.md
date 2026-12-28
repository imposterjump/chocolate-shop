# Handoff

The state right now, for whoever continues. **Rewritten at the end of every session**, not extended. History is in [PROGRESS.md](PROGRESS.md).

*Last update: 2026-12-28, end of planning. Written for the executor agent that starts building.*

---

## Where we are

**Planning is finished, the look is approved, there is no app code yet.** You build it, phase by phase.

| | |
|---|---|
| Rules for you | [CLAUDE.md](../CLAUDE.md) |
| All tasks in order, how to work, the reviewer | [PHASES.md](PHASES.md) |
| **How to build each task, step by step** | [phases/](phases/), start with [0-foundation.md](phases/0-foundation.md) |
| The look, approved on 2026-12-28 | [design/preview.html](design/preview.html): bright white chocolate is light mode, dark chocolate is dark mode |
| A tested configuration to start from | [reference/starter](reference/starter): settings, database, sign-in, all texts in both languages, colours, sample data |
| The agent that checks your work | [.claude/agents/code-reviewer.md](../.claude/agents/code-reviewer.md) |

**What the client wants, in their words:** *"production level … but with the most simple and clean architecture at the same time"* · *"very secure, and the edge cases should be covered, and it should be scalable"* · *"the most important thing for me is the mobile layout"* · *"simple, not too crowded and elegant"*.

---

## Next step

**[P0-01](phases/0-foundation.md#p0-01--check-the-pc)**: check the PC.

If Docker is missing, tell the client and go on with P0-02, P0-03, P0-04, P0-06 and P0-07. They need no database. The rest of Phase 0 waits. What "check is green" means until then stands in P0-01.

**What you may do without asking again** depends on the message the client starts you with. Without a clear yes there, ask **once, for all of it together**, before you begin:
1. a git repository in this folder with a first commit (nothing is uploaded),
2. `npm ci`, which installs the packages of the starter,
3. downloading the Docker images `postgres:18-alpine`, `axllent/mailpit:v1.35.1`, `node:26-alpine`, `hello-world`,
4. adapting the two skill files `code-review` and `update-docs`, which were written for another project.

---

## Decided. Do not ask, do not change

- The look in both modes. Pages can become simpler, not different. The client said *"there is still some things that will need to be removed"*: ask at gate 1 what.
- Six items: four boxes that take turns on the landing page, two small packs. No categories, no search.
- The cart: rows and one total.
- The technology and its exact versions. The order of the tasks. The reviewer after every task, one or two rounds.
- All rules in [REQUIREMENTS 2](REQUIREMENTS.md#2-business-rules), also those marked as assumptions.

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

Everything we need and when: [PRD 8](PRD.md#8-what-we-need-from-the-client).

---

## For the client: install Docker

Docker is the box the shop runs in. It needs one feature of Windows (WSL) and one program. This PC fulfils all requirements.

1. Right-click the Start button, choose **Terminal (Admin)**, confirm with Yes.
2. Type this and press Enter: `wsl --install --no-distribution`
3. **Restart the PC.**
4. Download **Docker Desktop for Windows (x86_64)** from [docs.docker.com](https://docs.docker.com/desktop/setup/install/windows-install/) and run the installer. Keep every suggested option.
5. Start Docker Desktop and accept its terms. An account is not needed, choose "Skip". Wait until it says that the engine is running.
6. Tell the agent: "Docker is ready." It checks the rest.

Docker Desktop is free for companies with fewer than 250 employees **and** less than 10 million US dollars of yearly revenue ([terms](https://docs.docker.com/subscription/desktop-license/)).

---

## How to look at the preview

Open `docs/design/preview.html` by double-click (the fonts need internet) and make the window as narrow as a phone. The strip at the top changes page, language, light and dark. A whole order can be tapped through; the codes `WELCOME10` and `EVENING25` work.

Every view has an address: `preview.html#scene=checkout&lang=ar&theme=dark&bare=1`. Scene names are in the [map of PAGES](PAGES.md#2-map). More switches: `pane=first|home|back|prep|open`, `id=evening|rose|garden|saffron|raspberry|pistachio`, `feat=0` to `3`, `full=1`, `gift=1`, `table=1`, `nav=1`, `at=20` (movement frozen at second 20). **Look at 390 × 664 first**, never at 390 × 844: that is the glass of a phone, not what its browser shows.

---

## Good to know

- **What is proven and what is not:** [PROGRESS, "Not checked yet"](PROGRESS.md#not-checked-yet). The largest unknowns are Docker and real phones, above all Safari on an iPhone. Both come early on purpose.
- The preview shows how it looks and moves, PAGES says what is on a page. The differences are [listed there](PAGES.md#not-in-the-preview).
- `docs/reference/starter` has files that start with a dot. `cp -r docs/reference/starter/. .` takes them along, `cp -r docs/reference/starter/* .` does not.
- The reviewer is loaded when a session starts. If it is not in your list of agents, see the last line of [PHASES, The reviewer](PHASES.md#the-reviewer).
- `npm run db:reset` deletes everything in the local database. Prisma asks an agent for the client's yes each time. You hardly ever need it.
- Check the documents after changing them: `node docs/reference/check-docs.mjs`.
