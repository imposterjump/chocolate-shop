# Handoff

The state right now, for whoever continues. **Brought up to date with every task** and rewritten at the end of every session, never just extended. History is in [PROGRESS.md](PROGRESS.md).

*Last update: 2027-01-02, evening. Phase 6 is pushed. **Phase 7 has begun**: what it can do on this PC without the client is done, the rest waits for them. **After it the look will change**. Written for an agent that has seen nothing of this before.*

**Contents:** [Not tested by hand](#not-tested-by-hand) · [Where we are](#where-we-are) · [The look will change](#the-look-will-change) · [Next step](#next-step) · [What runs on this PC](#what-runs-on-this-pc) · [How to test here](#how-to-test-here) · [How the client works](#how-the-client-works) · [GitHub](#github) · [Allowed](#what-the-client-allowed) · [Decided](#decided-do-not-ask-do-not-change) · [Open questions](#open-questions-for-the-client) · [Known gaps](#known-gaps-left-on-purpose) · [The preview](#how-to-look-at-the-preview) · [Good to know](#good-to-know)

---

## Not tested by hand

**The project is tested by programs** (unit, database and browser tests, measurements of layout, contrast and speed) **and read by AI reviewers**, one or two rounds for every task and every phase. The client knows it and wants it to stand here. **On 2026-12-30 they used it themselves for the first time**, on a phone and a laptop, as a customer and as the owner: the state at the end of Phase 4. What they did not like stands in [FEEDBACK.md](FEEDBACK.md). They have not said of anything that it works, so the list below stays as it was.

So never write "tested" or "works" without saying by whom. What nobody has checked at all stands in [PROGRESS, "Not checked yet"](PROGRESS.md#not-checked-yet): a real phone, Google and Apple themselves, a notification that really arrives, emails in Gmail or Outlook, a slip on paper, the Arabic by a native reader, a real card.

**What the client should try**, on their phone if possible. A line leaves this list only when they have said that it works:

1. As a customer: look around, find a gift for tomorrow, type a name.
2. As the owner: change a price, replace one of five photos, move a box to another place, set the stock of one to 0. The shop shows each of them at once.
3. As a customer: the walk of [gate 3](phases/3-ordering.md#gate-3), and one order against the clock, 90 seconds are the goal.
4. As the owner: pause the shop, make a code, change a branch.
5. The walk of [gate 5C](phases/5c-first-feedback.md#gate-5c), on the phone and on the laptop: is this what they had asked for?
6. The walk of [gate 4](phases/4-people-and-messages.md#gate-4): an order arrives, is prepared, sent out and delivered, a second one is picked up. Every email can be read at `localhost:8025`.

On their phone they open the copy of `npm run phone`, from anywhere, with its own mailbox instead of `localhost:8025`. **It is kept open**, in the newest state of `main`, see [What runs on this PC](#what-runs-on-this-pc). **They want this one address and no second copy:** once as a client, once as the admin, both walked through before it is sent.

---

## Where we are

| Phase | State. **None of it is tested by hand** |
|---|---|
| **0 Foundation** | **Finished on 2026-12-30**, tag `phase-0`, **approved by the client on the same day.** PostgreSQL 18 and the whole shop run in Docker (P0-05, P0-11), a fresh copy starts with nothing but the instructions, the reviewer did both rounds |
| **1 The look** | **Finished**, tag `phase-1`. Only P1-13 is open: nothing was checked on a real phone, [the list of questions](phases/1-the-look.md#p1-13--real-phones) waits for one iPhone and one Android phone. The client looks at everything by hand later, on their word gate 1 does not wait |
| **2 The range** | **Finished**, tag `phase-2`, **approved by the client on 2026-12-29.** All rules without a screen (2A) · all pages of the shop up to the cart (2B). The admin for chocolates, photos and stock (2C) |
| **3 Ordering** | **Finished**, tag `phase-3`. The client let gate 3 go in advance. Prices, stock, times, codes, payment and the limits (3A) · cart, checkout, card page, order page, "Find my order" (3B) · codes and settings in the admin (3C). Many buyers at the same moment are proven on the real PostgreSQL (P3A-03) |
| **4 People and messages** | **Finished**, tag `phase-4`, **approved by the client on 2026-12-30.** Sign-in with Google and Apple (built, but without real keys never tried against Google or Apple), the account, orders that move into it (4A) · order desk, one order, slip, preparation list, clients (4B) · ten emails in two languages and browser notifications (4C) |
| **5 Figures and team** | **Finished on 2026-12-30**, tag `phase-5`. The client let the next phase begin in advance. A public address to try the shop on a phone (P5-00) · the dashboard, on each chocolate how often it was sold, the export to Excel (5A) · the team (5B) · five loops and the review of the whole phase. **The Excel file was never opened in Excel**, it is not on this PC |
| **5C The first feedback** | **Finished on 2027-01-02**, tag `phase-5c`, lies under their address. The client let the next phases begin on the same day, and said of nothing that it works. Everything they had written on the first day of using it, and what the independent agent found: a way back, a page "Shop" with plus and minus, "My orders", light first, an admin in the look of the shop, a dashboard in cream cards, lists that can be searched, sorted and filtered, cancelling for somebody who calls. |
| **6 Hardening** | **Finished on 2027-01-02 as far as it goes without the client**, tag `phase-6`, the client let the next phase begin on the same day. Many people at once and two copies · security · speed on slow 4G · everything switched off once · backup and restore · the keyboard · the guide for the owner · tidying up. Three tasks had their own review only afterwards, when the client asked about it (P6-04, 05, 08): both rounds are done and repaired. **Open, marked `[!]` in [PHASES](PHASES.md#phase-6-hardening):** real phones, a screen reader, Firefox, the Arabic read aloud, the pictures of the guide. **One target is missed:** the cart, opened directly ([known gaps](#known-gaps-left-on-purpose)) |
| **7 Go-live** | **Begun on 2027-01-02.** The files for the server, the release, going back and the nightly encrypted copy stand and were played through on this PC (P7-01, P7-06): [SERVER](SERVER.md). Caddy itself, a domain, HTTPS and a real server were not. Everything else waits for the client |
| The new look | After Phase 7, not planned yet: [The look will change](#the-look-will-change) |

| Address | What |
|---|---|
| `localhost:3000/en`, `/ar` | The stage with the four boxes that take turns, below it more chocolates and what delivery costs. Whoever has ordered finds one quiet row that leads to it |
| `/en/shop` | All chocolates as a list, with plus and minus |
| `/en/shop/the-evening-box` | One chocolate: photos, price, the earliest time, "Make it a gift" with the name in chocolate, "Add to cart" |
| `/en/cart`, `/en/checkout` | The cart and the checkout. An order can be placed, in cash or with a test card, and has its own page with a receipt |
| `/en/orders` | My orders: those that this device remembers, and any other one with its number and email |
| `/en/sign-in`, `/en/account` | "Continue as Omar (sample)" signs in a sample customer: codes, orders, details, "Order it again" |
| `/en/admin` | The dashboard of the owner. The staff land on their orders |
| `/en/admin/orders`, `/en/admin/clients` | The order desk with the next step as one button, "What to make" with its slips, and everybody who has ordered |
| `/en/about`, `/en/refunds`, `/en/privacy`, `/en/terms` | About us, from the settings, and the legal pages, still drafts |
| `/en/anything` | "Not found" |
| `/en/style` | Every finished part of the design in every state. Development only |
| `/en/style/stage`, `/en/style/admin` | The stage with every photo and ground, the frame of the admin with sample data. After the first feedback fresh eyes gave the shop 32 of 40 and the admin 26. All they named was repaired, but not scored again, our target is 34 ([UX-LOOPS](design/UX-LOOPS.md)) |

**`/en/admin`: sign in with `OWNER_EMAIL` and `OWNER_PASSWORD` from `.env`.** Orders: the list with search, sorting and filters, one order, what to make. Clients: who they are, what they ordered, giving them a code. Chocolates: the list and the page of each one with its photos and how often it was sold. Stock: all numbers on one page. Discount codes: what each one does, how often it was used and what it gave away. Settings have three parts: the shop (pause, delivery, branches, times, extras), the team (invite somebody, change the role, switch off, send a new link), and "You and this device" (language, dark mode, sound, notifications, "Open the shop", "Sign out"). Dashboard, for today, 7, 30 or 90 days or all: sales, orders by status, clients, what was sold and what is left, what needs attention. Every number leads to its list. "Export all" on Orders, Clients and Stock gives an Excel file. Staff see Orders, Stock and "You and this device".

| | |
|---|---|
| Rules for you | [CLAUDE.md](../CLAUDE.md) |
| All tasks in order, how to work, the reviewer | [PHASES.md](PHASES.md) |
| How to build each task, step by step | [phases/](phases/), now [7-go-live.md](phases/7-go-live.md) |
| The shop on a server: setting it up, a new version, going back, the copies of the night | [SERVER.md](SERVER.md) |
| The guide for the owner, in both languages. Whoever changes a button, a word or a rule of the admin changes it there too | [OWNER-GUIDE.md](OWNER-GUIDE.md) |
| The look of today, approved on 2026-12-28, [until the new one](#the-look-will-change) | [design/preview.html](design/preview.html) |

**What the client wants, in their words:** *"production level … but with the most simple and clean architecture at the same time"* · *"very secure, and the edge cases should be covered, and it should be scalable"* · *"the most important thing for me is the mobile layout"* · *"simple, not too crowded and elegant"* · *"Everything will be containerized and pushed in a Docker container on a server."* · *"there should be a database that supports deploying on a server in case we wanted to switch"* · *"the most important users that will use the app is phone users, so make sure you handle that first and then all the other screens, this web app should work with all kind of devices and screens"*

**Three rules came on 2026-12-28** and stand in all documents: every item is one box of 15 pieces (`BR-30`) · pickup without a fee (`BR-31`), since 2026-12-29 at one of several branches · never earlier than 24 hours after ordering (`BR-11`). The approved preview is older: it shows sizes, "as soon as possible" and only delivery. Take its look, not these contents ([PAGES, Not in the preview](PAGES.md#not-in-the-preview)).

---

## The look will change

**On 2027-01-02 the client wrote that the owner of the shop does not like the look.** It will probably change soon, **after all phases are finished**: first the functions, Phase 6 and Phase 7, then the look. [Their words](FEEDBACK.md#2-january-2027). What the owner dislikes, and what they would like instead, nobody has told us yet.

**For whoever works now:**

- **Do not begin with a new look, and do not polish the old one.** No loops for taste, no scores, no drawings. A fault that stops somebody (covered, unreadable, cannot be pressed, jumps) is repaired as always.
- **Until a new look is approved, the one of today stays.** Whatever has to be added is built from the parts that exist, after [DESIGN](DESIGN.md). Nothing in between is invented.
- **Keep the functions apart from the look,** then the change is cheap: rules in `server/rules`, work in `server/services`, no decision in a component. That is the code rule anyway.
- **What depends on the look comes last, or twice.** Which tasks these are stands in [Phase 6](phases/6-hardening.md#what-depends-on-the-look) and [Phase 7](phases/7-go-live.md#what-depends-on-the-look).

**What a new look touches:** 21 files `src/app/*.css` (4,800 lines), `components/stage` and `lib/ground` (the moving chocolate), `components/ui`, and the markup of `components/shop` and `components/admin`. Of the tests `test:layout`, `test:glass`, and about 340 places in `tests/e2e` that find something by its class. The other 1,100 find it by its role, its label or its words and stay. **What it does not touch:** `server/`, the database, the emails' contents, and how the shop is used. The arrow back, plus and minus, "My orders", the filters and cancelling for a caller were wishes of the client about the way through the shop ([Phase 5C](phases/5c-first-feedback.md)), they have to survive.

**How it could begin, our suggestion, nobody has decided it:** ask the client for three things the owner dislikes, two or three shops they like, and what has to stay (the boxes that take turns, the dark mode, the colours) · make a page to open on the phone, as `design/preview.html` was, with two directions · the owner and the client choose · only then build it, as a phase of its own with its own file.

---

## Next step

**Gate 6 was answered on 2027-01-02:** "yes begin phase 7". In this order:

1. **Their answers to questions 5 and 8 to 12** [below](#open-questions-for-the-client). Without them nothing of [Phase 7](phases/7-go-live.md) can be finished: P7-01 needs a server, a domain and the download of Caddy, P7-02 to P7-05 need accounts, a contract and contents, P7-06 a place for the copies and somebody who is told. Everything that costs money, makes an account or publishes something needs their yes at that moment.
2. **Without them only one thing is left:** the limit for card orders that hold boxes without being paid (P7-04, step 7). It has to stand before cards are switched on.
3. **What Phase 6 left open,** as soon as somebody brings it: half an hour with an iPhone and an Android phone (P6-02, P6-05, P1-13), NVDA and Firefox after a yes to the download (P6-04, P6-05), a reader who grew up with Arabic (P6-07).
4. **Then the new look,** see above. With it come the cart that is too slow, the pictures of the guide and the tests that hang on the look.

**What the client writes about the shop in the meantime** goes word for word into [FEEDBACK](FEEDBACK.md). Small things (a word, a size, a fault): repair at once, `npm run phone`, tell them. New wishes about functions: an independent agent compares them with the shop, they get the verdict as a list with pictures and decide, then it is built. Wishes about the look: collect them for the new one. What they say works leaves the list at the top.

**They want the shop live on 15 January 2027.** That is decided, do not argue about it, plan for it. Phase 7 needs these things, and some take weeks, so **they are late already** ([PRD 8](PRD.md#8-what-we-need-from-the-client)):

1. **The payment gateway** is the largest risk, its approval can take weeks. Has the store sent the form? Which provider is it? If it comes late, the shop opens with cash, and cards are switched on afterwards.
2. A yes to the server (question 5 below) and the domain.
3. The real name, logo, photos, prices, branches and legal texts, **and the phone number, WhatsApp and email that customers reach**. Until then the shop shows invented ones, on their word.
4. Half an hour with one iPhone and one Android phone (P1-13, P6-02, P6-05).
5. Somebody who grew up with Arabic and reads all texts aloud (P6-07).
6. A yes to three downloads: the screen reader NVDA (P6-04), Firefox for the browser tests (P6-05), and the image `caddy:2.11-alpine` to try the files for the server on this PC (P7-01).
7. The name and phone of whoever looks after the server. It stands in the guide for the owner.

**Before each phase** tell the client its steps and what they will have afterwards, then begin. They asked for this on 2026-12-28.

### What the form of the payment gateway was told

On 2026-12-29 the client sent a photo of the technical form that the store has to fill in, and got these answers to copy. **Whoever changes one of them has to tell the gateway.**

| Question | Answer |
|---|---|
| Go-live | 15 January 2027 |
| Kinds of payment | All: card, Samsung Pay, Apple Pay, on **the gateway's own payment page** (hosted). No card number ever reaches our server |
| IP address of the test server | "Will be provided". **We still owe it**, it exists only with the server (P7-01) |
| Transactions a month | The client's own estimate, it stands on their form |
| Cart software | Built for this shop with Next.js 16.5.3, no Shopify, WooCommerce or Magento |
| Hosting | Microsoft Azure, UAE North, Dubai, **planned**: our suggestion, nobody has confirmed or ordered it |
| System, web server, language | Ubuntu Server 26.04 LTS, Caddy 2.11 in front of Node.js 26, TypeScript 6.0 |
| Own programs and interfaces allowed? | Yes, full control of the server |

### For the client: Google sign-in

About ten minutes, free of charge. Until then the shop shows only "Continue as Omar (sample)". Nothing else waits for it.

1. Open [console.cloud.google.com](https://console.cloud.google.com) with the Google account of the shop and make a new project with the name of the shop.
2. **OAuth consent screen:** type "External", the name of the shop, an email for questions. Under scopes only `email`, `profile` and `openid`.
3. **Credentials**, "Create credentials", "OAuth client ID", type **Web application**.
4. Authorised JavaScript origin: `http://localhost:3000`. Authorised redirect address, exactly like this: `http://localhost:3000/api/auth/callback/google`.
5. Copy the two values into `.env` yourself, behind `GOOGLE_CLIENT_ID=` and `GOOGLE_CLIENT_SECRET=`, and start the app again. **Never send them in a chat.**

For the real address both lines are added once more with `https://` and the domain (Phase 7). Apple needs a paid membership and HTTPS, so it comes only then too.

---

## What runs on this PC

| | |
|---|---|
| Docker Desktop | Installed on 2026-12-30 (engine 29.10.2, Compose 5.8.1, WSL 3.0.5). A terminal that was open before does not know `docker`: `export PATH="/c/Program Files/Docker/Docker/resources/bin:$PATH"` |
| `shop-db-1`, `shop-mail-1` | PostgreSQL 18.7 on 5432, mailbox on `localhost:8025`. They start again by themselves with Docker |
| `shop-app-1` | **An old build on port 3000**, from the morning of 2026-12-30, before the first feedback. Nobody uses it, the client wants only the public address. It does not follow changes in the code |
| `phone-…` (5 containers) | **The copy that the client opens on their phone**, with a public address and its own database, photos and mailbox. **It stays on until they say "disconnect"**, in the newest state of `main` (last started on 2027-01-02). `npm run phone` brings it to the newest state and keeps the data, `npm run phone -- stop` closes it. The name and the password of its owner stand in `.env.phone` and stay the same, never print them into a document. The addresses end when Docker or the PC restarts. **While they try it, it is theirs: never empty it, never stop it.** More: [ARCHITECTURE 18](ARCHITECTURE.md#18-docker-and-commands) |
| Databases | `shop`: the samples (6 chocolates, 40 orders), clean, **three migrations behind the code: `npm run db:deploy` before `npm run dev`**, then the old `shop-app-1` no longer fits to it, stop it. `shop_test`: only for `npm run check`, emptied by every run. `fill_test`: 50,000 invented orders to measure with, `npm run db:fill` makes it anew in a minute |
| `backups/` | One backup of `shop` from the trial of P6-06 (120 MB), not in git. `npm run backup` makes another one, 14 stay |
| `.env` | Complete for this PC: secret, owner, keys for notifications (made on 2026-12-30). Google and Apple are empty. Never print it. `owner:ensure` advises to remove `OWNER_PASSWORD`: on this PC it stays, the browser tests and the sign-in need it |

**When the PC was switched off, the public address is gone.** It happened on 1 and on 2 January 2027, and the client writes "rerun". Docker Desktop does not start with Windows, so start it and wait until `docker info` answers. Then `npm run phone`: two minutes, the same data, **new addresses**. Go through the new address once as the owner and once as "Omar (sample)", and send both addresses with name and password in one table. The mailbox has a new address too.

**Before `npm run dev` or `npm start`:** `docker compose --profile app stop app`, otherwise port 3000 is taken. `npm run dev` then moves to 3001 by itself, and sign-in fails there, because `APP_URL` says 3000. **To show the client the newest state again:** `docker compose --profile app up --build -d`.

**This PC is not only ours.** Other projects run on it, one of them has used 17 GB of memory. Never stop a program you did not start, stop your own by their process number. When tests fail in groups with time-outs, look at the free memory first.

---

## How to test here

`npm run check` takes about two minutes and uses `shop_test` alone. **Never two of them at once**, they share that database, and the tests `messages` and `devices` use port 1026. Not during a build either, both write the Prisma client.

**The browser tests, `test:layout` and `test:glass` write into the database of the app they look at.** So give them a shop of their own. After `npm run build`, in Git Bash, from the project folder, **everything in one call**: the next call has forgotten the `export`, and the tests would run against the shop of the client.

```bash
export PATH="/c/Program Files/Docker/Docker/resources/bin:$PATH"
export DATABASE_URL="postgresql://shop:shop@localhost:5432/trial?sslmode=disable" APP_URL=http://localhost:3001 UPLOADS_DIR="$TEMP/trial-photos"
npm run db:deploy && npm run owner:ensure && npm run db:seed
node scripts/start.mjs > "$TEMP/trial-app.txt" 2>&1 & APP=$!                    # the port follows APP_URL
until curl -sf localhost:3001/api/health; do sleep 1; done                      # otherwise Playwright builds and starts one itself
npx playwright test --project=phone-en --project=phone-ar --project=desktop-en --project=iphone --workers=4 --output="$TEMP/trial-1"
npx playwright test --project=alone --project=alone-ar --project=alone-desktop --project=alone-iphone --no-deps --workers=1 --output="$TEMP/trial-2"
kill $APP; docker exec shop-db-1 dropdb -U shop --force trial
```

- The two runs take 13 and 4 minutes, so start the call in the background.
- **`--output` must stay.** Without it every run empties `test-results`, and there lie the sign-ins of the team that the second run needs.
- To save time, run the second line at the same time from a **copy of the folder** with its own build, port and database, and there `--project=team` once before. From the same folder it does not work, not even with another port and database: both save the sign-ins of the team in `test-results`, and `arrivals`, `changes` and `settings` then stand in front of the sign-in.
- One file only: the same call with `npx playwright test desk --project=phone-en --output=…` in the middle. The sign-in of the team comes along by itself, only not with `--no-deps`.
- `test:layout` and `test:glass` look at every page and need 15 minutes and more: split them by name, `npm run test:layout -- "^admin"`. The names stand in `scripts/pages.mjs`.
- **One or several files of the lone tests** (`order`, `ordering`, `settings`, `arrivals`, `changes`) **only with `--no-deps`**: without it Playwright first runs all 2,000 others, they depend on them. With a fresh database `npx playwright test --project=team --output=…` once before, otherwise the saved sign-ins belong to the old one, and every page of the admin is the sign-in.
- **Red from waiting?** Look at the load of the whole PC before you look at the code. On 2027-01-02 tests of another project took all 16 threads, and `/api/health` needed 9 seconds.
- **Memory:** two copies of the shop, a browser run with six workers and the public copy were too much for 32 GB together. Two copies go as long as one of them has a single worker. At most five workers.
- **While tests or a build run, change nothing they read:** no source during `npm run build`, no `tests/e2e` and `scripts/pages.mjs` during a browser run, no new build under a running app.
- **A browser test that is red once** is either a real fault or a test that looks too early. Unpack its `trace.zip` and read the times before you change anything. Both have happened. Typical: a message "Saved" that is still there from the save before (wait until the bar is empty), two places measured one after the other while the page is still filling, a dialog found by its role alone (the toast has the role `dialog` too, so name the dialog).
- **A race is only proven when its test turns red without the lock.** Try it in a copy. On 2026-12-30 two of eight tests stayed green without the lock they were written for, because the buyers already waited for each other somewhere else.
- **Reviewers** get the task, the round, what is new, and which ports and databases are yours. Tell them every time: change nothing, build nothing, and never call `npx` or `npm` in a folder without `node_modules`, because it downloads. It happened twice.

---

## How the client works

- They write short messages in plain English, sometimes from another device while you work. A question about progress wants a short answer: what is done, what runs, what is needed from them.
- They want to be asked rarely and all at once, with a recommendation. Whatever is not theirs to decide: decide it, write it down, go on.
- When something has to be copied somewhere (a form, an email), give it as one block to copy, without comments in between.
- They want speed, and they want honesty: say what is not tested, correct yourself when a number was wrong.
- They decide on gates and dates. They are not a programmer on this project: no file names and no jargon in messages to them.

---

## GitHub

**Public since 2026-12-29: <https://github.com/imposterjump/chocolate-shop>**, branch `main`, remote `origin`. The client allowed this one push, after Phase 1 and with every test green. **Since 2026-12-29 every finished phase may be pushed** with its tag, when all tests are green. That is their standing yes to the rule "ask before pushing" in CLAUDE.md, and it goes no further. Phases 0 to 5C are online, each with its tag. Phase 6 was finished and committed on 2027-01-02, its tag and its push followed on the same day. What came after it lies only on this PC. In the middle of a phase: ask.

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
| 2026-12-29 | **Pushing `main` and the tag of the phase after every finished phase**, when all tests are green. Done for Phases 0 and 2 to 6, and for 5C |
| 2026-12-29 | Downloading WebKit for the browser tests. It is installed on this PC |
| 2026-12-29 | Gate 3 in advance: when Phase 3 is finished, two rounds of review, commit, and Phase 4 may begin without waiting |
| 2026-12-30 | Docker Desktop installed with the checked installer, after they had installed WSL and restarted: "can u take over from here" |
| 2026-12-30 | This hand-over: finish the Docker tests, bring all documents up to date, commit. **Another agent goes on** |
| 2026-12-30 | **Gates 0 and 4:** the foundation with Docker and Phase 4 are approved, both "not manual", tested only by programs and the reviewer. Phase 5 may begin |
| 2026-12-30 | A public address for this PC, with a sign-in as owner and as customer, so that they can try everything on their phone while they are away. For that `cloudflare/cloudflared:2026.12.2` was downloaded |
| 2026-12-30 | **Their first feedback, as the independent agent recommends it,** with their four answers ([FEEDBACK](FEEDBACK.md#what-was-decided)): build it as soon as Phase 5 is finished and pushed |
| 2026-12-30 | Working on several steps at the same time, "u should now have plenty of resources". And **one public address is enough**, no second copy on this PC: "just make sure the links are admin and client and both are fully functional" |
| 2026-12-30 | **The public address stays on until they say "disconnect".** `main` was pushed on their word although the review of 5C is not finished |
| 2027-01-02 | **Phases 6 and 7 may begin**, with another agent. After them the look will change. This hand-over and its push to `main` |
| 2027-01-02 | **Gate 6, and the part of Phase 7 that this PC can do:** server files, release, nightly backup. "yes begin phase 7 and make sure phase 6 took both code reviwer iterations" |

**Ask before anything else** that installs, downloads, deletes, costs money or goes online.

---

## Decided. Do not ask, do not change

- The look in both modes, **until the new one is approved** ([The look will change](#the-look-will-change)). Do not change it before, in no direction.
- Six items, each a box of 15 pieces. Four of them take turns on the landing page, and nothing covers them any more. No sizes, no categories, no search in the shop.
- Everything in [Phase 5C](phases/5c-first-feedback.md#decided-by-the-client), also what it leaves as it is.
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
| 6 | At the checkout Dubai is chosen already. With none chosen nobody sends a box to the wrong emirate, but everybody has one tap more | Leave it | Opening |
| 7 | The boxes behind an order that is on its way go on taking turns, although another one was ordered | Leave it | – |
| 8 | **May the leftovers on this PC be deleted?** A copy of the test tool `vitest` (48 MB) that a reviewer downloaded without asking, in the cache of npm, folder `_npx/69c381f8ad94b576`. And about 1,300 folders of sample photos in `uploads/products` (120 MB) from test databases that no longer exist; the 14 that the table `ProductImage` names have to stay | Yes, both. **Not without their word**, they were asked about the first one on 2026-12-30 | – |
| 9 | **What does the owner dislike about the look, and what do they like?** | Three things they dislike, two or three shops they like, and what has to stay | The new look |
| 10 | **Does the shop open on 15 January with the look of today,** or only with the new one? | Ask early, it decides about the date. A new look can be put on later without losing an order. If the owner does not want to be seen like this, the look has to come before P7-07 and P7-08 | Phase 7 |
| 11 | **Are 50 boxes in one order the right limit?** Since 2027-01-02 the shop holds everybody to it, the texts had always said "Up to 50 at a time" (`BR-13`) | Yes. One number in `lib/limits.ts` | Opening |
| 12 | **Three downloads,** free, they stay on this PC: Firefox, NVDA, Caddy | Yes | What is left of Phase 6, and P7-01 |

Everything we need and when: [PRD 8](PRD.md#8-what-we-need-from-the-client).

### About the look, when the client has seen Phase 1

**Set aside since 2027-01-02:** the look will change, so nobody has to ask these any more. They stay as a list of what was noticed. Is this what you approved, and what can we still take away?

| # | On the page now | The question | Our suggestion |
|--:|---|---|---|
| 1 | The first screen shows a box, its name and its price. That we deliver, and where, stands further down | Is one short line missing there? | Leave it calm. The page of every chocolate already says that we deliver and how long it takes |
| 2 | Very bright or very dark liquid makes the slab of glass nearly disappear for a moment | Fine, or a little more edge? | Fine. The words on it stay readable at every moment, that is measured |
| 3 | The names of the four boxes stand above their lines only on wide screens. A phone shows only the lines | Fine? | Yes. The name of the box that stands there is written large |
| 4 | "Not found" is a plain page | Or a stage with a chocolate? | Plain. Hardly anybody sees it |
| 5 | A shared link shows a chocolate on a calm ground in its colours, not the name of the shop | Fine? | Yes. WhatsApp writes the name beside it |
| 6 | Before anybody types, the plaque in "Make it a gift" shows a pale example, "Sara", as in the preview | Empty instead? | Leave it. The field beside it now says "For example Sara" |
| 7 | To take away, if anything: the name of the shop in the footer, the reference number on the error page | One of them? | The name can go. With the number we find the error in the log |

**Different from the preview, on purpose:** single chocolates are drawn larger, so that they weigh as much as a box; the boxes have the approved size · the chocolate on its own page is a little smaller on phones, so that the 24 hours are seen without scrolling · darker lines below the boxes and a veil above the title, both so that one can read them · "Only 3 boxes left" instead of "Only 3 left", because 15 pieces are in a box · no sizes.

---

## Known gaps, left on purpose

Found, thought through and not closed. Whoever wants to close one reads the reason first.

| Gap | Why it stays |
|---|---|
| A stranger can order as a guest with somebody else's email. The address of that order then stands in the next checkout of that person's account | It is there to be seen and changed, and the owner of the email hears of the order at once (one that waits for its payment counts for nothing there, P6-03). Whoever has no account yet finds the name and mobile of such an order in it after their first sign-in, in the same way. Closing it needs a mark "was signed in" on the order, so a migration. A half solution was tried and taken back ([PROGRESS](PROGRESS.md), P4-02) |
| Several cash orders sent in the very same moment can get past "three open ones" (`BR-25`) | Only on purpose, the limit of requests ends it at about seven, and the team sees them. No extra lock for that |
| Whoever has "Change status" open while a cancelled order runs out of time reads "Something is missing" | Opening it again solves it |
| If the token of Apple gets older than 180 days, Apple refuses. It is made when the app starts | Every release starts the app. It stands in P7-02 |
| If the email with an invitation or a password link cannot be sent, the owner is not told | The answer never waits for the mail server, otherwise its time would tell a stranger who is in the team. The log says it, and "Send a new password link" sends another one |
| The page of a card payment keeps the language of the order | A real gateway does the same. Looked at again with P7-04 |
| **The cart, opened directly on slow 4G, misses `NFR-PRF-01`** (`npm run test:speed`): complete after 4.6 s in English and 5.0 in Arabic instead of 2.5, and it jumps by 0.10 and 0.11 with two boxes, by up to 0.45 with more (allowed is 0.1) | Only the browser knows what is in the cart, so lines and photos can come only after the scripts. Who comes from "Add to cart" does not feel it: 2.5 s, the line with its photo after 3.4, jump 0.03. A repair needs a script before the first picture, or an empty page until then. The cart is drawn anew with the new look, decide it there. Asking for the cart while the ring still runs was tried and brought nothing |
| A browser that keeps nothing (storage switched off) has the cart only as long as the page lives. It is empty after changing the language or coming back from a declined card | Rare, and the order itself works, in cash and by card. Keeping the cart elsewhere would mean a cookie or the database, for very few people |
| With the keyboard in the header of the admin on a phone, the page goes to its beginning. In Safari's engine 3 of the 14 fields of the checkout stand behind the header when one goes backwards with the keyboard | Small, and the header is part of the look that will change. The test of P6-04 goes only forward and not in Safari's engine, so it says nothing about this |
| Small things about the pages, all P3 | "Open" in [UX-LOOPS](design/UX-LOOPS.md), Phases 3 and 4 |

---

## How to look at the preview

**It shows the look the client approved on 2026-12-28, not the shop of today:** first page, header, menu, all chocolates, cart, My orders and the admin were changed on their word (Phase 5C). For those look at the running shop.

Open `docs/design/preview.html` by double-click (the fonts need internet) and make the window as narrow as a phone. The strip at the top changes page, language, light and dark. A whole order can be tapped through; the codes `WELCOME10` and `EVENING25` work.

Every view has an address: `preview.html#scene=checkout&lang=ar&theme=dark&bare=1`. Scene names are in the [map of PAGES](PAGES.md#2-map). More switches: `pane=first|home|back|prep|open`, `id=evening|rose|garden|saffron|raspberry|pistachio`, `feat=0` to `3`, `full=1`, `gift=1`, `table=1`, `nav=1`, `at=20` (movement frozen at second 20). **Look at 390 × 664 first**, never at 390 × 844: that is the glass of a phone, not what its browser shows.

---

## Good to know

- **What is proven and what is not:** [PROGRESS, "Not checked yet"](PROGRESS.md#not-checked-yet). The largest unknown are real phones, above all Safari on an iPhone.
- **Before a commit that changes a page:** `npm run check`, then a finished build and against it the browser tests, `npm run test:layout` and, when something on a stage changed, `npm run test:glass`, all of them in [a shop of their own](#how-to-test-here). Pictures in all sizes, languages and modes: `npm run shots`.
- **A test that has never failed proves nothing.** Break the rule on purpose, once, and look whether a test turns red. In Phase 1 this found more than ten tests that would have let a mistake pass. Unknown addresses and errors behave differently in development mode: break and test them on a finished build.
- **The reviewer** is loaded when a session starts. If `code-reviewer` is not in your list of agents, start a general agent that follows its file, see the last line of [PHASES, The reviewer](PHASES.md#the-reviewer).
- **Join commands with care:** `check && git add -A; git commit` commits even when the check fails. It happened once. Use `&&` up to the end.
- **Stopping the app on Windows:** ending the shell that runs `npm run dev` can leave its child on port 3000. It still answers, but every page that is not built yet becomes a 500 ("worker exited with code 3221225794"), and `npm run test:e2e` then tests that instead of the finished build. Find out who listens on port 3000 and stop that process.
- Git Bash does not hand `TZ=America/New_York` or a path like `/app` to Windows programs unchanged. PowerShell does.
- `npm run db:reset` deletes everything in the local database. Prisma asks an agent for the client's yes each time. You hardly ever need it.
- Check the documents after changing them: `node docs/reference/check-docs.mjs`.
