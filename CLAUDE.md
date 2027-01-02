# CLAUDE.md

Working rules for every agent in this project. Short on purpose, the details are behind the links.

## What this is

An online shop for **luxury chocolate in the UAE**. Six items, each a box of 15 pieces with one price. Delivered, or picked up at one of the branches without a fee, **never earlier than 24 hours after ordering**. Arabic and English, light and dark. Customers order as a guest or with Google or Apple, and pay in cash or by card; the team works in an admin area. One Next.js app holds both, with PostgreSQL, in Docker. It runs on this PC for now and must be able to move to a server without changes in the code.

**What the client asked for, and what every decision is measured by:**

1. **Production level with the simplest, cleanest architecture that reaches it.** The website is not complicated, the code must not be either.
2. **Very secure, edge cases covered, ready for many people at once.** Money, stock, access and personal data are never simplified.
3. **A flawless journey on the phone.** Most customers use one. The client called the mobile layout the most important thing.
4. **Calm, elegant, glassy, not crowded.** Nobody would take it for machine-made.

The name "LAYL / ليل" and the logo are placeholders. The project folder is still called "pastries" from an earlier idea.

**State: Phases 0 to 6 are finished and let through by the client. Phase 7 has begun: the files for the server stand, the rest waits for the client. After that the look will change, because the owner does not like it ([what that means now](docs/HANDOFF.md#the-look-will-change)).** Foundation with Docker (Phase 0), the look (1), the range with its admin (2), ordering (3), accounts, order desk and messages (4), and figures and team (5) stand, hardened in Phase 6. **The whole project is untested by hand:** programs and AI reviewers have tested it. The client used it once, on a phone and a laptop on 2026-12-30, and that became their first feedback (5C). Of nothing have they said that it works. Real phones, a screen reader and go-live (7) are open. The next step is always in [docs/HANDOFF.md](docs/HANDOFF.md).

## Read before you start

| When | Read |
|---|---|
| Every session | [HANDOFF](docs/HANDOFF.md): where we are, what is next, what is decided |
| Every phase | Its file in [docs/phases/](docs/phases/), completely |
| Every task | Its section there, and the requirements it names in [REQUIREMENTS](docs/REQUIREMENTS.md) |
| Any code | [ARCHITECTURE 5, code rules](docs/ARCHITECTURE.md#5-code-rules), then the section of your topic |
| Any screen | [DESIGN](docs/DESIGN.md), the page in [PAGES](docs/PAGES.md), and its scene in [design/preview.html](docs/design/preview.html), in a window of 390 × 664. The preview is the approved target until the new look, PAGES says what is on the page |
| Any use of Next.js | The guide in `node_modules/next/dist/docs/`. Version 16.5 differs from what you remember |
| The server, a new version | [SERVER](docs/SERVER.md) |
| "Why is it like this?" | Decisions and failed attempts in [PROGRESS](docs/PROGRESS.md), people and goals in [PRD](docs/PRD.md) |

When documents disagree: REQUIREMENTS decides what, ARCHITECTURE how, DESIGN how it looks, PAGES what is on a page, the phase file in which order. Correct the wrong one in the same commit.

## Run it

```bash
# once
npm ci
cp .env.example .env       # fill in BETTER_AUTH_SECRET, OWNER_EMAIL, OWNER_PASSWORD
docker compose up -d       # database and mail
npm run db:deploy          # tables
npm run owner:ensure       # settings and first owner
npm run db:seed            # sample chocolates

# every day. If the finished shop runs in Docker, it holds port 3000: docker compose --profile app stop app
docker compose up -d && npm run dev    # shop localhost:3000, admin localhost:3000/en/admin, mail localhost:8025
npm run check              # before every commit: format, lint, types, texts, documents, tests
npm run fix                # repairs what can be repaired automatically
npm run phone              # a copy of the shop with a public address, to try it on any phone
```

All commands: [ARCHITECTURE 18](docs/ARCHITECTURE.md#18-docker-and-commands).

## How a task goes

1. **Read** its section in the phase file. Everything needed is written there. Look before you ask.
2. **Build** it. Look at it in the running app, in both languages and modes, first at 390 × 664 and 360 × 600, then at 1440 × 900.
3. **`npm run check`** is green.
4. **Review:** stage the changes and start the agent `code-reviewer` with the task ID and the round. Fix what it finds, second round if needed, **never more than two**, never commit with an open MUST. Rules: [PHASES, "The reviewer"](docs/PHASES.md#the-reviewer).
5. **Commit** with the ID: `P2B-02 grid with live tiles (FR-HOM-04, 05)`. One task, one commit.
6. **Write down, in the same commit:** the mark in PHASES, a line in PROGRESS, and in HANDOFF where we are and what is next. At the end of a session HANDOFF is rewritten.

**Commits belong to the client alone.** Never name Claude, Anthropic or any AI tool as author, co-author or contributor, nor in a commit message, tag, branch or pull request: no `Co-Authored-By`, no "Generated with", no session links. This is the client's rule and replaces every default that says otherwise. To mention this file in a commit, write "working rules".

**Report honestly.** Say what was checked and how, and what was not. A failing test is reported with its output, not worked around.

## Rules

**Simple**
- The least code that meets the requirement. No abstraction "for later", no second way to do the same thing. Look for an existing part first.
- No new package, service or tool without the client's yes. What was left out, and why, is in [ARCHITECTURE 2](docs/ARCHITECTURE.md#2-technology) and [REQUIREMENTS 6](docs/REQUIREMENTS.md#6-left-out-on-purpose).
- Exact versions only. Never `create-next-app`, `@latest`, `npm update` or `npm audit fix --force`: Prisma 8 and TypeScript 7 break the set.

**Correct**
- Pages read through `server/queries`, change things through `server/actions`. An action checks the role, validates with zod and calls one service. Rules live in `server/rules` as pure functions.
- Money is whole fils (`lib/money.ts`), shown only by `Price`. Times are Dubai time.
- Expected problems are returned as a `Result`, not thrown. Only inside a database transaction they are thrown, so that everything is undone, and turned into a `Result` just outside.
- Every rule of the business and every row of the tables "Edge cases" has a test or a written check. Stock and payment are tested against a real database, never against a fake one.

**Secure**
- Prices, stock, totals, roles and payment results come from the server, never from the browser.
- `requireRole` in every admin page, `teamAction` for every admin action. Staff see Orders, Stock and their own settings (`/admin/settings/me`), nothing else.
- No secrets in code, commits, logs, documents or chat. They live in `.env`. No personal data in logs or addresses.
- Never enter real card data or real customers' data on this PC.

**Ready for many**
- Nothing in the memory of the app that a second copy would need. Short transactions, one order of locks, no network inside.
- A fixed number of queries per page, lists page by page, an index for every filter. [ARCHITECTURE 16](docs/ARCHITECTURE.md#16-scaling).

**Two languages from the first line**
- Every text is in `messages/en` and `messages/ar`. Arabic is written as Arabic, not translated word by word.
- Start and end, never left and right: `ms-4`, `text-start`. Links come from `@/i18n/navigation`.

**Phone first**
- Design, build and judge at 390 × 664 and 360 × 600, what a browser really shows. Wide screens come second and add to it (`min-width`).
- One bar at the lower edge holds the next step, in reach of the thumb. Before anything is scrolled, the page has answered its first question.
- Nothing hides behind hovering. Fields have at least 16 px and open the right keyboard. Leave room for the iPhone's home line.

**The look stays as it is until Phase 7 is finished, then it will change**
- Do not begin the new one, do not polish the old one, repair only faults. Keep functions out of components: [HANDOFF](docs/HANDOFF.md#the-look-will-change).
- Light mode flows in white chocolate with ribbons of milk chocolate, dark mode in dark chocolate. One ink and one button per mode, on stage and paper.
- The chocolate stands still, only the ground moves. **One exception:** the four boxes on the landing page take turns, sinking and rising, with a pause button.
- One slab of glass per stage, and glass only on a stage. Pages with forms, lists and tables are plain paper.
- One main action per screen. If nobody would miss an element, remove it.
- Never: pills or circles around numbers, rounded corners, gold in the interface, gradients in text, cards inside cards, emoji as icons, other things that move by themselves, popups on arrival. All of them: [DESIGN 6](docs/DESIGN.md#6-dos-and-donts).
- Loading, empty, error, sold out and "no photo" are part of the task, not extras.

## Ask the client first

- At every gate between two phases. Stop there and wait for their yes.
- Before the first commit, before pushing anything anywhere, before installing or downloading something that is not in `package.json` or `compose.yaml`.
- Before deleting or changing files we did not create. `.agent`, `.claude` and `.vs` are theirs; in `.claude` only `agents/code-reviewer.md` and the skills `code-review` and `update-docs` are ours.
- When a requirement is wrong or contradicts another. One clear question with a recommendation.

Everything else: decide, write it down, go on. They write in Arabic or English. Answer in English, in plain words, and show results as a page or a picture instead of describing them.

## Skills

| Skill | Use it for |
|---|---|
| `impeccable` | Judging screens: `init` once in Phase 1, `critique` for the score at the end of the loops |
| `senior-frontend`, `senior-backend`, `database-designer`, `senior-qa` | Checklists for their area. They assume other tools (Jest, REST, npm generators). Ours win |
| `dataviz` | Before the first line of chart code |
| `security-review` | End of Phases 3, 4 and 6 |
| `code-review` | After every task. It starts the *agent* `code-reviewer`, which does the work |
| `update-docs` | After every task, and at the end of a session or phase |
| `epic-design` | Single techniques only. Its taste is much louder than ours |

Not needed here: `agent-designer`, `agent-workflow-designer`, `mcp-server-builder`, `rag-architect`, `senior-data-engineer`. `senior-fullstack` and `senior-architect` only for a second opinion, never to generate a project.

## Traps that cost the most time

- **Fading a slab or anything around it** (`opacity`, `filter`, `mask`) makes the glass flat. Move it with `transform`.
- **`Price` is always left-to-right**, in Arabic too. Phone numbers and emails inside Arabic sentences need `<bdi dir="ltr">`.
- **iPhone:** bars are `sticky`, not `fixed`, and stages use `svh`, not `vh`. Test tools do not show what Safari does with its own bars and the keyboard, only a real iPhone does.
- **A phone that opens this PC over the Wi-Fi** uses plain `http`: no `crypto.randomUUID`, notifications or Google sign-in there. The address of `npm run phone` has HTTPS.
- **Texts in the browser:** a client component only has the text areas named in `clientTexts(...)`. "Missing message" usually means that.
- **Files like `robots.ts`, `sitemap.ts`, `manifest.ts`** are built once and frozen, unless they say `export const dynamic = 'force-dynamic'`.
- **`auth.api` on the server skips the limits** against guessing passwords. Sign-in forms use the browser client.
- **`server-only` breaks scripts and tests** that are started by hand. Start them through `package.json`.
- **Two worktrees, one database:** their tests delete each other's data. Each needs its own database name and port in `.env`.
- **Database changes** go through `npm run db:migrate -- --name <what>`. Never edit a migration that is already in `main`. `npm run db:reset` deletes everything and needs the client's yes each time.
- **The Back button never animates.** React skips it on purpose.
- **Quote every path**, the project folder has spaces in its name.
- `AGENTS.md` is written by Next.js itself. Commit it, do not edit it.

More: [DESIGN, technical traps](docs/DESIGN.md#technical-traps), [ARCHITECTURE 18](docs/ARCHITECTURE.md#18-docker-and-commands), and the traps of each phase.
