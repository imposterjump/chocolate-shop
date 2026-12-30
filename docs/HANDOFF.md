# Handoff

The state right now, for whoever continues. **Brought up to date with every task** and rewritten at the end of every session, never just extended. History is in [PROGRESS.md](PROGRESS.md).

*Last update: 2026-12-30, at the end of Phase 4.*

---

## Where we are

| Phase | State |
|---|---|
| 0 Foundation | Everything that needs no Docker is done. **Open until the client has installed Docker:** P0-05 with the real PostgreSQL 18 and the mail catcher · P0-11 the app in Docker · the reviewer on the whole phase (P0-12) · P0-13 gate 0 |
| **1 The look** | **Finished**, tag `phase-1`. Only P1-13 is open: nothing was checked on a real phone, [the list of questions](phases/1-the-look.md#p1-13--real-phones) waits for one iPhone and one Android phone. The client looks at everything by hand later, on their word gate 1 does not wait |
| **2 The range** | **Finished**, tag `phase-2`, **approved by the client on 2026-12-29. Not tested by hand:** all automated tests are green and the reviewer did both rounds, but the client has not tried it yet. All rules without a screen (2A) · all pages of the shop up to the cart (2B). The admin for chocolates, photos and stock (2C) |
| **3 Ordering** | **Finished**, tag `phase-3`. The client let gate 3 go in advance. **Not tested by hand.** Prices, stock, times, codes, payment and the limits (3A) · cart, checkout, card page, order page, "Find my order" (3B) · codes and settings in the admin (3C). Many buyers at the same moment are proven on the real PostgreSQL (P3A-03) |
| **4 People and messages** | **Finished**, tag `phase-4`, **waits at gate 4 for the client's yes. Not tested by hand.** Sign-in with Google and Apple (built, but without real keys never tried against Google or Apple), the account, orders that move into it (4A) · order desk, one order, slip, preparation list, clients (4B) · ten emails in two languages and browser notifications (4C) |

**To look at:** `npm run dev`, then

| Address | What |
|---|---|
| `localhost:3000/en`, `/ar` | The stage with the four boxes that take turns, below it all six chocolates and what delivery costs |
| `/en/shop/the-evening-box` | One chocolate: photos, price, the earliest time, "Make it a gift" with the name in chocolate, "Add to cart" |
| `/en/cart`, `/en/checkout` | The cart and the checkout. An order can be placed, in cash or with a test card, and has its own page with a receipt |
| `/en/sign-in`, `/en/account` | "Continue as Omar (sample)" signs in a sample customer: codes, orders, details, "Order it again" |
| `/en/admin/orders`, `/en/admin/clients` | The order desk with the next step as one button, "What to prepare" with its slips, and everybody who has ordered |
| `/en/about`, `/en/refunds`, `/en/privacy`, `/en/terms` | About us, from the settings, and the legal pages, still drafts |
| `/en/anything` | "Not found" |
| `/en/style` | Every finished part of the design in every state. Development only |
| `/en/style/stage`, `/en/style/admin` | The stage with every photo and ground, the frame of the admin with sample data. At the end of Phase 4 the shop has 36 of 40 and the admin 34, our target is 34 ([UX-LOOPS](design/UX-LOOPS.md)) |

**`/en/admin`: sign in with `OWNER_EMAIL` and `OWNER_PASSWORD` from `.env`.** Orders: the list, one order, what to prepare. Clients: who they are, what they ordered, giving them a code. Chocolates: the list and the page of each one with its photos. Stock: all numbers on one page. Discount codes: what each one does, how often it was used and what it gave away. Settings: pause, delivery, branches, times, extras, the shop. Dashboard, export and the team come with Phase 5 and are missing in the sidebar until then. Staff see Orders and Stock only.

| | |
|---|---|
| Rules for you | [CLAUDE.md](../CLAUDE.md) |
| All tasks in order, how to work, the reviewer | [PHASES.md](PHASES.md) |
| How to build each task, step by step | [phases/](phases/), next [5-figures-and-team.md](phases/5-figures-and-team.md) |
| The approved look | [design/preview.html](design/preview.html) |

**What the client wants, in their words:** *"production level … but with the most simple and clean architecture at the same time"* · *"very secure, and the edge cases should be covered, and it should be scalable"* · *"the most important thing for me is the mobile layout"* · *"simple, not too crowded and elegant"* · *"Everything will be containerized and pushed in a Docker container on a server."* · *"there should be a database that supports deploying on a server in case we wanted to switch"* · *"the most important users that will use the app is phone users, so make sure you handle that first and then all the other screens, this web app should work with all kind of devices and screens"*

**Three rules came on 2026-12-28** and stand in all documents: every item is one box of 15 pieces (`BR-30`) · pickup without a fee (`BR-31`), since 2026-12-29 at one of several branches · never earlier than 24 hours after ordering (`BR-11`). The approved preview is older: it shows sizes, "as soon as possible" and only delivery. Take its look, not these contents ([PAGES, Not in the preview](PAGES.md#not-in-the-preview)).

---

## Next step

**Stop: gate 4. Phase 5 begins only after the client's yes.** Show them the result, answer their questions, wait. After the yes: [P5A-01](phases/5-figures-and-team.md#p5a-01--queries-for-the-figures). They want the shop live on **15 January 2027**.

**Proven only once Docker is there:** many at the same moment (P3A-03). Run `many.test.ts` 20 times in a row, and the tests in `payments.test.ts`, `status.test.ts`, `item-editor.test.ts` and `stock.test.ts` that wait for it, then the second round of the reviewer on P3A-03 and `npm run test:load` once more.

**Phases 2 to 4 are still to be tried by hand by the client**, on their phone if possible:

1. As a customer: look around, find a gift for tomorrow, type a name.
2. As the owner: change a price, replace one of five photos, move a box to another place, set the stock of one to 0. The shop shows each of them at once.
3. As a customer: the walk of [gate 3](phases/3-ordering.md#gate-3), and one order against the clock, 90 seconds are the goal.
4. As the owner: pause the shop, make a code, change a branch.
5. The walk of [gate 4](phases/4-people-and-messages.md#gate-4): an order arrives, is prepared, sent out and delivered, a second one is picked up. Emails can only be read once Docker is there, or in the pages that `npm run mails` writes.

How a phone opens this PC over the Wi-Fi: [P1-13](phases/1-the-look.md#p1-13--real-phones).

**Without Docker** Phase 2 was built to its end. Two things stay open until it is there: seeing the emails (P2C-01, P4C-01) in a mailbox, because the mail catcher runs in Docker, and the proof that two people can save at the same moment (P2C-04, P2C-06), because the stand-in works off one question after the other. The three tests for it are written and wait.

**As soon as the client says "Docker is ready"**, finish the task at hand, then:

1. **[P0-01](phases/0-foundation.md#p0-01--check-the-pc)** once more: `docker --version`, `docker compose version`, `docker run --rm hello-world`. The four ports were free on 2026-12-28.
2. **[P0-05](phases/0-foundation.md#p0-05--database-and-mail)**: `docker compose up -d`, `npm run db:deploy`, `npm run owner:ensure` twice, `npm run db:seed`, then the whole `npm run check` and `npm run test:e2e`. Everything has only run against the stand-in so far (PostgreSQL 17.5, one connection). If something is red now, look at that difference first.
3. Then P0-11, the first half of P0-12 and P0-13. At gate 0: show the result, stop, wait for the client's yes.

### For the client: Google sign-in

About ten minutes, free of charge. Until then the shop shows only "Continue as Omar (sample)", and everything else works.

1. Open [console.cloud.google.com](https://console.cloud.google.com) with the Google account of the shop and make a new project with the name of the shop.
2. **OAuth consent screen:** type "External", the name of the shop, an email for questions. Under scopes only `email`, `profile` and `openid`.
3. **Credentials**, "Create credentials", "OAuth client ID", type **Web application**.
4. Authorised JavaScript origin: `http://localhost:3000`. Authorised redirect address, exactly like this: `http://localhost:3000/api/auth/callback/google`.
5. Copy the two values into `.env` yourself, behind `GOOGLE_CLIENT_ID=` and `GOOGLE_CLIENT_SECRET=`, and start the app again. **Never send them in a chat.**

For the real address both lines are added once more with `https://` and the domain (Phase 7). Apple needs a paid membership and HTTPS, so it comes only then too.

### Without Docker

The packages of `npm ci` contain a small PostgreSQL that runs in memory. Our own script starts two, one for the app and one for the tests. In the background, from the project folder:

```bash
node scripts/stand-in-db.mjs 5432 5433                                                    # the app, the tests
npm run db:deploy && npm run owner:ensure && npm run db:seed                              # in this order. Everything is gone after a restart
DATABASE_URL="postgresql://shop:shop@localhost:5433/shop?sslmode=disable" npm run check   # never without this address
```

- **It knows only one database and ignores names.** `npm run check` without the address above would empty the database of the app.
- `DATABASE_URL` in `.env` ends with `?sslmode=disable`, because it knows no encryption. Docker accepts that too, so it can stay.
- Never `npx prisma dev`: it downloads a package, even for `--help`.
- **Never the server of the package** (`pglite-socket`): with transactions it mixes up the answers of two clients, and tests fail for reasons that do not exist.
- **Tests that fail in groups with time-outs** usually mean a busy PC. All browser tests at once need about 5 GB of free memory. Nothing else should run beside them.
- It hears one client after the other, so it proves nothing about several buyers at the same moment.

**Before each phase** tell the client its steps and what they will have afterwards, then begin. They asked for this on 2026-12-28.

---

## GitHub

**Public since 2026-12-29: <https://github.com/imposterjump/chocolate-shop>**, branch `main`, remote `origin`. The client allowed this one push, after Phase 1 and with every test green. **Since 2026-12-29 every finished phase may be pushed** with its tag, when all tests are green. Phases 1 to 4 are online. In the middle of a phase: ask.

- **The ready-made skills are not part of it**, not even in old commits: other people wrote them, and most do not say that they may be published. They lie in this folder all the same, `.gitignore` names what is left out. Ours are `agents/code-reviewer.md`, `code-review` and `update-docs`.
- The history was written anew for that. The old one with the skills is kept on this PC as `refs/backup/before-publishing`. So push only `git push origin main`, **never `--all`, `--mirror` or `--tags`**. The tag of a phase goes up by its name: `git push origin phase-1`.
- There is no licence: everybody may look, nobody may reuse it. The client can change that at any time.

---

## What the client allowed

| When | What |
|---|---|
| 2026-12-28 | A git repository in this folder · `npm ci` · downloading the Docker images `postgres:18-alpine`, `axllent/mailpit:v1.35.1`, `node:26-alpine`, `hello-world` · adapting the skills `code-review` and `update-docs` |
| 2026-12-29 | After Phase 1, when every automated test is green: a new public repository on GitHub and the push, or a branch on this PC. Then Phase 2 without waiting at gate 1. All other gates still wait |
| 2026-12-29 | Gate 2: Phase 2 is approved without a test by hand, and Phase 3 may begin |
| 2026-12-29 | **Pushing `main` and the tag of the phase after every finished phase**, when all tests are green. Done for Phases 2 to 4 |
| 2026-12-29 | Downloading WebKit for the browser tests. It is installed on this PC |
| 2026-12-29 | Gate 3 in advance: when Phase 3 is finished, two rounds of review, commit, and Phase 4 may begin without waiting |

**Ask before anything else** that installs, downloads, deletes, costs money or goes online.

---

## Decided. Do not ask, do not change

- The look in both modes. Pages can become simpler, not different.
- Six items, each a box of 15 pieces. Four of them take turns on the landing page. No sizes, no categories, no search.
- Delivery or pickup without a fee, never earlier than 24 hours after ordering, a pickup neither.
- **Several branches** with one shared stock and the same times. Three invented ones until the real addresses arrive.
- A code reduces chocolates and extras, not the delivery. Customers cancel until preparation starts. A gift may be paid in cash by the person who receives it, and the checkout says so.
- The cart: rows and one total.
- The technology and its exact versions. The order of the tasks. The reviewer after every task, one or two rounds.
- All rules in [REQUIREMENTS 2](REQUIREMENTS.md#2-business-rules), also those marked as assumptions.
- **Commits belong to the client alone**, no AI tool is named anywhere in them. The rule is in [CLAUDE.md](../CLAUDE.md#how-a-task-goes), name and email are set in this repository.

---

## Open questions for the client

Those for Phase 3 were answered on 2026-12-29, see "Decided" above. None of the others stops the work. No answer: build what stands in REQUIREMENTS.

| # | Question | Our suggestion | Needed before |
|--:|---|---|---|
| 1 | Names and addresses of the real branches, in both languages | Three invented ones until then | Phase 7 |
| 2 | Google sign-in details (steps in [P4A-01](phases/4-people-and-messages.md#p4a-01--google-apple-and-the-demonstration-sign-in)) | | Phase 7. Until then the sample customer signs in |
| 3 | The real name, logo, six items and photos. An open box must show its 15 pieces, our samples show 9 | Placeholders until then | Phase 7 |
| 4 | What must somebody say who picks up an order? Now the number is enough | Number **and** name. The number cannot be guessed any more, but it can be overheard. A sentence for the team, nothing in the code waits for it | Opening |
| 5 | Where will the shop run? For the form of the payment gateway we suggested a server at Microsoft Azure in Dubai, nobody has confirmed it | That one | Phase 7, better now: the gateway wants its address |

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
| 7 | Before anybody types, the plaque in "Make it a gift" shows a pale example, "Sara", as in the preview | Empty instead? | Leave it. The field beside it now says "For example Sara" |
| 8 | To take away, if anything: the name of the shop in the footer, the reference number on the error page | One of them? | The name can go. With the number we find the error in the log |

**Different from the preview, on purpose:** single chocolates are drawn larger, so that they weigh as much as a box; the boxes have the approved size · the chocolate on its own page is a little smaller on phones, so that the 24 hours are seen without scrolling · darker lines below the boxes and a veil above the title, both so that one can read them · "Only 3 boxes left" instead of "Only 3 left", because 15 pieces are in a box · no sizes.

---

## For the client: install Docker

Docker is the box the shop runs in, here and later on the server. It needs one feature of Windows (WSL) and one program. This PC fulfils all requirements.

1. Right-click the Start button, choose **Terminal (Admin)**, confirm with Yes.
2. Type this and press Enter: `wsl --install --no-distribution`
3. **Restart the PC.**
4. Open the folder **Downloads → Docker Desktop** and run **Docker Desktop Installer.exe**. It was downloaded from docker.com on 2026-12-28 and its signature was checked. Keep every suggested option.
5. Start Docker Desktop and accept its terms. An account is not needed, choose "Skip". Wait until it says that the engine is running.
6. The restart closes the session. Start a new one in this folder and write: **"Docker is ready. Read docs/HANDOFF.md and go on."** The agent checks the rest.

Docker Desktop is free for companies with fewer than 250 employees **and** less than 10 million US dollars of yearly revenue ([terms](https://docs.docker.com/subscription/desktop-license/)).

---

## How to look at the preview

Open `docs/design/preview.html` by double-click (the fonts need internet) and make the window as narrow as a phone. The strip at the top changes page, language, light and dark. A whole order can be tapped through; the codes `WELCOME10` and `EVENING25` work.

Every view has an address: `preview.html#scene=checkout&lang=ar&theme=dark&bare=1`. Scene names are in the [map of PAGES](PAGES.md#2-map). More switches: `pane=first|home|back|prep|open`, `id=evening|rose|garden|saffron|raspberry|pistachio`, `feat=0` to `3`, `full=1`, `gift=1`, `table=1`, `nav=1`, `at=20` (movement frozen at second 20). **Look at 390 × 664 first**, never at 390 × 844: that is the glass of a phone, not what its browser shows.

---

## Good to know

- **What is proven and what is not:** [PROGRESS, "Not checked yet"](PROGRESS.md#not-checked-yet). The largest unknowns are Docker and real phones, above all Safari on an iPhone.
- **Before a commit that changes a page:** `npm run check`, then a finished build (`npm run build`, `npm start`) and against it `npm run test:e2e`, `npm run test:layout` and, when something on a stage changed, `npm run test:glass`. Pictures in all sizes, languages and modes: `npm run shots`.
- **A test that has never failed proves nothing.** Break the rule on purpose, once, and look whether a test turns red. In Phase 1 this found more than ten tests that would have let a mistake pass. Unknown addresses and errors behave differently in development mode: break and test them on a finished build.
- **The reviewer** is loaded when a session starts. If `code-reviewer` is not in your list of agents, start a general agent that follows its file, see the last line of [PHASES, The reviewer](PHASES.md#the-reviewer).
- **Join commands with care:** `check && git add -A; git commit` commits even when the check fails. It happened once. Use `&&` up to the end.
- **Stopping the app on Windows:** ending the shell that runs `npm run dev` can leave its child on port 3000. It still answers, but every page that is not built yet becomes a 500 ("worker exited with code 3221225794"), and `npm run test:e2e` then tests that instead of the finished build. Find out who listens on port 3000 and stop that process.
- Git Bash does not hand `TZ=America/New_York` or a path like `/app` to Windows programs unchanged. PowerShell does.
- `npm run db:reset` deletes everything in the local database. Prisma asks an agent for the client's yes each time. You hardly ever need it.
- Check the documents after changing them: `node docs/reference/check-docs.mjs`.
