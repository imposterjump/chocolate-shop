# Progress

What was done, decided and tried. The plan is in [PHASES.md](PHASES.md), the very next step in [HANDOFF.md](HANDOFF.md).

**How to keep it:** newest entries first. Past tense for what was done, exact file names, no "did some work on". Decisions and failed attempts get a line **every time**: they save the next agent from repeating them. For each task also write what the reviewer found: `Reviewer: 2 rounds, 1 must (stock of equal lines), 2 should`.

**Contents:** [Status](#status) · [Blocked](#blocked) · [Completed](#completed) · [Decisions log](#decisions-log) · [Failed approaches](#failed-approaches) · [Not checked yet](#not-checked-yet) · [Environment status](#environment-status) · [Work log](#work-log)

---

## Status

| Phase | State | Gate |
|---|---|---|
| Planning | Finished on 2026-12-28 | **Look approved by the client on 2026-12-28.** An executor agent starts Phase 0 |
| 0 Foundation | **Started on 2026-12-28.** What needs Docker is left open on the client's word: P0-05 for real, P0-11, the reviewer on the whole phase, P0-13 | Open |
| 1 The look | **Started on 2026-12-28**, before gate 0, on the client's word: "continue next phase" | |
| 2 The range | Not started | |
| 3 Ordering | Not started | |
| 4 People and messages | Not started | |
| 5 Figures and team | Not started | |
| 6 Hardening | Not started | |
| 7 Go-live | Not started. Waits for things from the client | |

The tested configuration ("the starter") was moved into the project root by P0-03. No page of the shop exists yet.

---

## Blocked

| What | Why | Who can solve it | Since |
|---|---|---|---|
| P0-05 with the real PostgreSQL, P0-11, the reviewer on the whole phase (P0-12), P0-13 with gate 0 | WSL and Docker Desktop are not installed. They need administrator rights and one restart. The installer lies in the Downloads folder of the PC, steps in [HANDOFF](HANDOFF.md#for-the-client-install-docker) | Client | 2026-12-27 |
| End of Phase 1 | One iPhone and one Android phone are needed for P1-13 | Client | 2026-12-27 |
| P7-01 to P7-05 | Domain, server, email service, Apple membership, gateway, photos, legal texts. Full list in [PRD 8](PRD.md#8-what-we-need-from-the-client) | Client | 2026-12-27 |

---

## Completed

| Date | What | Note |
|---|---|---|
| 2026-12-29 | **P1-12** `scripts/icons.mjs` with `app/{icon.svg,apple-icon.png,favicon.ico}` and `public/icon-{192,512}.png`, `app/manifest.ts`, `server/share-picture.ts` with both `opengraph-image.ts` | 198 unit, 49 database and 396 browser tests pass on the finished build, 18 skipped. Layout: 420 pages, 9,444 texts, **nothing found**. 8 rules broken on purpose, all noticed. Edge cases of the plan: a chocolate without photo, a photo with its own background, one that does not exist (404), a shop without any box. A picture takes 70 ms to draw, 900 before the review found that it was written as AVIF in between. By hand: complete addresses in both languages also with another `APP_URL`, the manifest asks for the name each time, the tags stand early enough in the page for messengers. Not checked: how WhatsApp and an iPhone show them, they need an address on the internet. Reviewer: 2 rounds, 0 must, 4 should (a picture written as AVIF in between, many at once drew the same picture, a box that does not stand there first, three missing tests), 4 notes, all solved |
| 2026-12-29 | **P1-11** `components/admin/{frame,sidebar,table,save-bar,leave-guard,sign-in}.tsx`, `app/{admin,table}.css`, the look of the sign-in page, the sample on `/style/admin` | 198 unit, 44 database and 375 browser tests pass on the finished build, 18 skipped. Layout: 420 pages, 9,444 texts, lowest contrast 6.34 to 1, one finding (the icon for the browser tab, P1-12). 15 rules broken on purpose, each one is noticed now: a page without a check below `/admin` was missed at first, because the test looked at three addresses only. Edge cases of the plan: 100 new orders in the sidebar, an email address of 60 characters (it pushed the last column out of the page), unsaved changes with links, "Sign out", a new tab, a closed tab, "Leave" that leads to the same page. The Back button cannot be stopped reliably, that is accepted and written down. The sign-in page sends only its own texts, not those of the whole admin. Looked at: 390 × 664, 360 × 600 and 1440 × 900, both languages and modes. Not checked: Safari, a real phone, a real sign-in (P2C-01). Reviewer: 2 rounds, 1 must (a long email address pushed the last column out of the page), 7 should (a layout that protected nothing, the focus after Undo, Discard and Save, a low window, texts of the admin sent to strangers …), 3 notes, all solved |
| 2026-12-29 | **P1-10** `scripts/{pages,inspect,check-layout,check-glass,shots}.mjs`, `tests/e2e/a11y.test.ts`, a third project `phone-en` for the browser tests | 198 unit, 44 database and 324 browser tests pass on the finished build, 18 skipped. **Layout:** 312 pages, 6,044 texts on paper, lowest contrast 6.34 to 1. One finding, the icon for the browser tab, comes with P1-12. **Contrast on the moving stage and on glass:** 96 views, 2,184 texts at 10 moments each, none below 4.5, lowest 5.04. It found one real fault: under an open menu the header could leave, and "Close" stood on the bare liquid (2.2 to 1). The header stays there now, with a test. 40 mistakes planted on purpose, all found, many of them only after the review: a wrong address counted as checked, icons and small photos behind the camera and an invisible button were not noticed, the contrast tool did not read the common list, and the button that stops the boxes was never seen by any tool. "Not found" and "Error" are a little higher now, so that their button is in reach of the thumb. Not done: WebKit for the phone projects, it is a download the client has not said yes to, so they run in Edge. Not checked: Safari, a real phone. Reviewer: 2 rounds, 4 must (a wrong address counted as checked, icons and photos behind the camera, the contrast tool had a list of its own, WebKit was left out without a word), 9 should, 5 notes, all solved |
| 2026-12-29 | **P1-09** `app/[locale]/(shop)/shop/[slug]/page.tsx`, `components/shop/item/{photos,choose}.tsx`, `app/item.css`, the parts `quantity`, `option-row`, `field`, `fold`, `switch`, `getItem` in `server/queries/shop.ts` | 198 unit, 44 database and 177 browser tests pass on the finished build, 11 skipped. 15 rules broken on purpose, all noticed by a test (the old price, the quantity in the button, more than there are, more than 50, the reason, the reason covering the 24 hours, the bar moving under the thumb, the slab behind the menu, the 24 hours on the first screen, swiping past the ends, a finger on the small pictures, the photo after Back, two broken addresses, the focus after Back). Edge cases of the plan: an unknown address (404), a broken one (400, also with a dot in it: such addresses passed the proxy and got neither the language nor the security policy), Arabic, more than 50 in stock. Looked at by the reviewer with made-up items: on offer and nearly gone at once, sold out (no button), no photo, eight photos, a name of 60 characters. The chocolate is a little smaller than in the preview on phones, 244 instead of 272 px, so that the 24 hours are seen before scrolling at 360 × 600. "Only 3 boxes left" instead of "Only 3 left", which could mean pieces. Also changed: the cells of an option (`option-cells`), two details of the sample page `/style`. Looked at: 390 × 664, 360 × 600 and 1440 × 900, both languages and modes. Not checked: Safari, a real phone. Reviewer: 2 rounds, 0 must, 7 should (the reason at the limit covered the 24 hours · a finger on the small photos held the page · after Back another photo was marked, the same in the cells for days and times · the reason stood in the wrong place at 400% zoom · unreadable addresses answered 500 · no test for the limit of 50), 5 notes, all solved |
| 2026-12-29 | **P1-08** `components/stage/{boxes.tsx,use-turn.ts,stage.tsx}`, `app/{boxes,turn}.css`, `lib/{session,idle}.ts`, `server/queries/shop.ts`, `server/rules/shop.ts`, the home page | 197 unit and 43 database tests, 148 browser tests against the finished build. Script on arrival: `/en` 176 KB of 200. 25 rules broken on purpose, each turned a test red: the clock (its speed, the end of a turn, it waits for the keyboard, out of sight and while another page is on its way, every full line asks again for the photos), two turns at once, the last choice counts, also when the first photo is slow, price and link change together with the box, Back finds its box again, also after leaving in the middle of a turn, lines and swipes in Arabic, screen readers hear only what somebody chose, the pause is remembered, less motion, a photo that does not arrive and one that comes later, the edge of the screen belongs to the phone, the lines without JavaScript, zooming with two fingers, a new tab, only the box opens the chocolate. Checked by a script: names of different length (nothing moves, both languages, phone and wide), a tab that is really hidden, Edge itself with two tabs, for 15 and for 60 s (goes on from the same moment), light to dark and English to Arabic in the middle of a turn, one single box (no lines, no pause button), no box with a place. Found while reading it again, before the reviewer: nobody could zoom into the stage with two fingers, a chocolate opened in a new tab stopped the boxes for good, a photo that failed once never came again, on phones the whole stage opened the chocolate instead of the box alone (put right in two steps: the link is now as large as the box, no longer as its photo). Looked at: 390 × 664, 360 × 600 and 1440 × 900, both languages and modes. Not checked: Safari, a real phone. Reviewer: 2 rounds, 2 must (in a tab that is really hidden the clock ran on · when no other photo had arrived the boxes never turned again), 5 should (a box turned although it had just been stopped · a slow photo beat the last choice · Back in the middle of a turn showed the wrong box · a page change that was given up stopped the clock for good · two rules nobody used yet), 3 notes, all solved |
| 2026-12-29 | **P1-07** `components/ui/{focus-on-change,offline,crash}.tsx`, `components/stage/travels.tsx`, `i18n/{navigation,progress}.tsx`, "Not found" and "Error" inside the shop, outside of it and for the frame of everything (`global-error`) | 189 unit and 43 database tests, 117 browser tests against the finished build. Script on arrival: `/en` 168 KB of 200, 5 KB more than before, half of it because the last error page carries the shared texts of both languages. 20 rules broken on purpose, each turned a test red: "Chocolates" pressed twice from the menu and on wide screens, back to where one was, the line in a pressed link, the menu that waits for the next page and does not take the focus back, the focus on the title, not after the Back button, after "Try again", the piece that travels, but not when the movement is stopped, 404 for unknown addresses, movement after a 404, the reference on the error page, the offline line only after a moment, gone afterwards and in one line with large text, "Try again" that shows it is busy. Tried with planted faults on a finished build: the frame of the shop breaks, and the frame of everything breaks. Both answer 500 with plain words and a reference that stands in the log, and nothing of the real message is in the page. Looked at: 390 × 664, 360 × 600 and 1440 × 900, both languages and modes. Not checked: Safari, a real phone, a screen reader. Reviewer: 2 rounds, 2 must (after "Chocolates" the Back button lost the old place, only buttons showed that the next page is on its way), 5 should |
| 2026-12-29 | **P1-06** `components/shop/{header,header-frame,menu-button,phone-menu,footer,whatsapp,wordmark}.tsx`, `components/ui/{language-link,theme-switch}.tsx`, `app/frame.css`, `server/queries/settings.ts`, the layout of the shop | 189 tests without a database, 43 with one, 101 browser tests against the finished build. 20 rules broken on purpose, each turned a test red: "Chocolates" pressed twice, glass on the stage and on paper, solid for whoever asks for less transparency, no frame after a finger and no header that stays in Safari (imitated in Edge), the menu when the phone is turned, the header leaves, returns with the first move up and stays while the keyboard is inside it, the language link keeps the question mark, the bars of the browser take the chosen mode, no slab behind the menu, Back on Android, a link closes the menu, a menu that cannot be loaded, "Skip to the content". Script on arrival: `/en` 160 KB, `/en/style/stage` 165 KB, the menu 25 KB only when it is opened. Looked at in 390 × 664, 360 × 600 and 1440 × 900, both languages and modes, menu open and closed, on a stage and on paper, in high contrast mode. Measured: at least 16 px between the parts of the header from 320 to 440 px, also with a name of 30 characters and with "Change order"; zoom of 200% and 400% and text at 200%, nothing cut off, everything in the menu can be reached. By the way: `items.test.ts` failed when an earlier run had left something in the database, now it cleans up before it starts too. Only looked at, without a test: no WhatsApp number, licence and tax number in the footer, the menu on a phone lying on its side. Not checked: Safari, a real phone. Reviewer: 2 rounds, 3 must ("Chocolates" did nothing when pressed twice, «عربي» was 41 px wide to touch, the header stayed glass for whoever asks for less transparency), 7 should (a long name touched the cart, the menu stayed open when the phone was turned, the focus in Safari), 3 notes. All solved |
| 2026-12-28 | **P0-14** `prisma/schema.prisma`, the migration `20261228183650_one_box_pickup_24_hours`, `prisma/{sample-data,seed}.ts`, `scripts/ensure-owner.ts`, `lib/{types,limits,when}.ts`, the list, `/style`, `Price` without "from" | 189 tests without a database, 43 with one, 84 browser tests against the finished build. Both migrations on an empty database and the second one on a database that had the first; Prisma then finds no difference between tables and schema. Owner script and samples twice: nothing doubled, a branch address that somebody typed stays. Looked at: the list and `/style` in 390 × 664, 360 × 600 and 1440 × 900, both languages and modes. Not checked: a real PostgreSQL 18. Reviewer: 2 rounds, 0 must, 2 should (no test placed a delivery without a fee, the samples replaced a branch address typed only in Arabic), 3 notes. All solved |
| 2026-12-28 | **P0-08, once more:** photos are written as AVIF instead of WebP (`services/photos.ts`, `storage.ts`, `components/ui/photo.tsx`) | Found while measuring the pages of Phase 1 on a slowed-down phone (processor 4 times slower, 1.6 Mbit, 390 × 664). Largest content visible: home 2652 → 1356 ms, chocolate page 3040 → 1544 ms, Arabic home 2904 → 1352 ms, wanted is less than 2500. Pictures on arrival 355 → 145 KB. Quality compared as numbers and by eye, with edges and soft shadows on light and dark ground. After the review: an upload uses one processor core, and photos with their own background that are more than three times as high as wide are refused, because they took 1.3 GB of memory. Not checked: Alpine Linux in Docker (P0-11), Safari. Reviewer: 2 rounds, 0 must, 4 should (two processor cores per upload made the pages wait, a wrong reason in a comment, no test for the exception of tall cut-outs, a message that did not say what to change), 4 notes, all solved |
| 2026-12-28 | **P1-05** `components/stage/{stage,piece}.tsx`, the looks `stage`, `piece`, `piece-fill`, `slab`, `slab-side` in `app/stage.css`, the page `/style/stage` (`?ground=`, `?photo=own`, `?photo=none`) | 189 tests without a database, 39 with one, 82 browser tests against the finished build. The stage beside the preview over all four grounds, light and dark, 390 × 664 and 1440 × 900, 16 pairs: about 4 of 100 pixels clearly different, looked at: the logos of Google and Apple (they come with the sign-in) and the edge of the box, whose photo is framed by our own code. Glass while moving: after sliding in the pixels are the same as before (0.00 of 255), for comparison with the forbidden `opacity` 4.43. Text at 100 to 200% in all 13 sizes and both languages, 208 combinations: nothing cut off, nothing scrolls sideways. The camera area of an iPhone imitated by the browser. Not checked: Safari, a real phone, a real photo with its own background. Reviewer: 2 rounds, 2 must (with very large text the stage cut off its main button, some phones loaded the photo of 1600 px), 5 should (no border where there is no glass, no test for the place of the piece, text of the slab beside the camera, two sentences that promised too much), all solved. Of its last notes one is kept: `grid-area: auto` in `.piece-fill` does nothing yet, the page of one chocolate has other rows (P1-09) |
| 2026-12-28 | **P1-04** `lib/ground/{shader,colours,gpu,engine,load}.ts`, `lib/movement.ts`, `components/stage/ground.tsx`, `components/ui/movement.tsx`, `app/stage.css`, a new part of `/style` | 189 tests without a database, 39 with one, 66 browser tests against the finished build. Eleven rules were broken on purpose (repainting after a new size, never under 390 px, tiles, out of view, mode, switch, remembering it, a lost context, slow devices, the frozen second, an engine that cannot be loaded), each turned a test red. The tests for a lost context and for the engine were rewritten after round 2 and then repeated 60 times each, all green. `/style` looked at in 390 × 664 and 1440 × 900, both languages and modes, and with three device pixels per point; at 320 × 480 by the reviewer. Against the preview: the shader is the same text, and all 16 numbers it gets are the same in both modes at 390 × 664 and 1440 × 900 (one device pixel per point), so the pictures are the same. Processor slowed down 4 times: the lists of tasks above 50 ms are the same with and without the ground, none while it moves or while scrolling. Reviewer: 2 rounds, 0 must, 6 should (a picture copied from a lost context, a cap on the zoom that the preview does not have, the engine asked for again and again when it cannot be loaded, two rules without a test, a sentence in DESIGN, a test that was sometimes red without a mistake), 3 notes, all solved. Not explained: once in 200 runs under load the first picture did not come within 5 seconds, 286 recorded starts afterwards were all fine. Until it comes the gradient is shown |
| 2026-12-28 | **P1-03** `components/ui/{dialog,toast,bar}.tsx`, a new part of `/style` | 184 tests without a database, 39 with one, 42 browser tests against the finished build. Seven of the rules were broken on purpose (dialog that does not scroll, bar that does not stick, message on the bar, message that leaves early or never, "Undo" that works twice), each turned a test red. `/style` looked at in 390 × 664, 360 × 600, 740 × 360 and 1440 × 900, both languages and modes, and in high contrast mode. Back while a dialog is open, inside the app and with a full page load: dialog, dark area and scroll lock are gone, and Forward does not bring them back (checked by hand). Reviewer: 2 rounds, 2 must (invisible focus ring of the message, an English name for screen readers in Arabic), 6 should (focus lost after "Undo", four rules without a real test, two options nobody used, bar not from edge to edge, dialogs without a connection, a wrong sentence about page weight), 5 notes. All solved |
| 2026-12-28 | **P1-02** `components/ui/{field,option-row,choice-cell,quantity,fold,switch}.tsx`, `app/forms.css`, a new part of `/style` | 184 tests without a database, 39 with one, 28 browser tests against the finished build. `/style` looked at in 390 × 664, 360 × 600 and 1440 × 900, both languages and modes, and in high contrast mode. Reviewer: 2 rounds, 0 must, 7 should (an error text could not hold a phone number, days lower than approved, no pointer over rows, a paler line under the last size, three things nobody used, no test for four sizes, no rows on phones on `/style`) |
| 2026-12-28 | **P1-01** `components/ui/{button,link-button,price,icon,drawings,photo,note,skeleton,empty}.tsx`, `app/parts.css`, the page `/style` | 184 tests without a database, 39 with one, 16 browser tests against the finished build. `/style` looked at in 390 × 664, 360 × 600 and 1440 × 900, both languages and modes. Reviewer: 2 rounds, 1 must (the focus ring of the main button was white on white), 7 should (busy line on the edge, shapes lost in high contrast mode, a replaced photo stayed hidden, blurred preview off centre, edge cases without a test, two documents that contradicted the code), 3 notes. All solved |
| 2026-12-28 | **P0-10** `src/server/queries/items.ts`, `src/app/[locale]/(shop)/page.tsx`, `AGENTS.md` (written by Next.js) | 39 tests with a database, 184 without, and the 4 browser tests for the first time, against the finished build. Both languages looked at on a phone screen: right order, names, prices and descriptions, all photos arrive. Reviewer: 1 round, 0 must, 0 should, 3 notes, all solved |
| 2026-12-28 | **P0-09** `prisma/seed.ts`, ten pictures in `prisma/photos/` | 37 tests with a database, 184 without. Run against three stand-in databases: an empty one gets 6 items, 14 photos, 3 codes and 6 clients in 15 seconds, a second run adds nothing, a deleted photo folder is repaired, production is refused. Reviewer: 1 round, 0 must, 2 should (a photo narrower than 480 px was thrown away by the second run, one sentence was out of date), 1 note. All solved |
| 2026-12-28 | **P0-08** `src/server/storage.ts`, `server/services/photos.ts`, `lib/photo.ts`, `app/media/[...key]/route.ts`. `docs/reference/frame-cutout.mjs` is now part of the service and was deleted | 37 tests with a database, 184 without. Eight mistakes made on purpose, all noticed. All sample photos looked at: every piece stands on the same line. Reviewer: 2 rounds, 1 must (an upright pack lost its top), 5 should (files left open when a visitor leaves, four tests that proved too little or were missing, one wrong sentence), 2 notes. All solved. Found by us in between: wide shadows ended in a visible line |
| 2026-12-28 | **P0-05, as far as it goes without Docker:** the tables, `owner:ensure` (twice) and the 7 older database tests on a stand-in, PostgreSQL 17.5 in memory | How to start it: [HANDOFF, Without Docker](HANDOFF.md#without-docker). The tests also pass with the clock of the PC in New York |
| 2026-12-28 | **P0-12, second half:** `.claude/skills/code-review` and `update-docs` adapted to this project | `code-review` points to the agent, `update-docs` names our files and when each is written. Before that they asked for MongoDB, a delivery company and Egyptian pounds. The old versions are in the first commit. `update-docs` was started and followed for this commit. Right after the change the session still gave out the old text, a few minutes later the new one. `code-review` is listed with its new description, not started yet. Reviewer: not needed (–) |
| 2026-12-28 | **P0-07** `src/lib/result.ts`, `limits.ts`, `types.ts`, with a test for `settle` | The compiler compared every type with the contract in ARCHITECTURE 5: no difference. `PhotoRow` is missing on purpose and comes with the photo service, because `types.ts` must not load the database client. An error code without a text does not compile. Reviewer: 1 round, 0 must, 0 should, 1 note (the name in chocolate has 20 characters, not letters), solved |
| 2026-12-28 | **P0-06** `src/lib`: `money`, `digits`, `phone`, `dates`, `when`, `slug`, `csv`, each with its test. `types.ts` begins with `Translator` | 105 new tests, 175 in all. Ten mistakes made on purpose, all noticed. Reviewer: 2 rounds, 0 must, 5 should (Arabic thousands mark in prices, text keys not checked, time zone not proved, zero in brackets in phone numbers, limits of phone numbers without a test), 2 notes, all solved. **To know:** `(0)` is left out of every number, so an Italian landline written as `+39 (0)6` loses a zero it needs. Accepted |
| 2026-12-28 | **Checked early for P0-11, without Docker:** a fresh clone of P0-03 in a folder with a space, `npm ci`, build without any settings, start of the finished package | Build green, no `.env` in the package. Without a database: health check 503, page 500 without technical words, unknown address 404. `BETTER_AUTH_SECRET` missing, or the demonstration sign-in in production: the app ends with code 1 and says which setting. Security headers are there |
| 2026-12-28 | **P0-04** `.env` made from `.env.example`, secret and owner password written into it by a small command, never printed | Git ignores it. The local test login (`OWNER_EMAIL`, `OWNER_PASSWORD`) stands in that file. Reviewer: not needed (–) |
| 2026-12-28 | **P0-03** Starter moved from `docs/reference/starter` to the project root, `npm ci`, `check-docs.mjs` added to `npm run check`, 12 links in the documents corrected | 394 packages, 0 security notices. Format, lint, types, documents and 70 unit tests are green. The 7 tests with a database wait for P0-05. Reviewer: not needed (–) |
| 2026-12-28 | **P0-02** Repository on branch `main`, first commit with the plan and the starter | Looked through before the commit: no `.vs`, `.env`, `node_modules`, no keys. No remote, nothing uploaded. Author of all commits is the client |
| 2026-12-28 | **P0-01** PC checked: Node 26.15.0, npm 11.21.3, git 2.56.1, ports 3000, 5432, 8025, 1025 free, 440 GB free on D | WSL and Docker missing. Docker Desktop 4.103.0 downloaded from docker.com, signature of Docker Inc is valid. Not run: it needs administrator rights |
| 2026-12-28 | **Plan for the executor:** `docs/phases/`, one file per phase with steps, exact values, edge cases, threats and proofs for every task. All documents brought to version 2 | 102 tasks. Written so that the executor does not have to ask |
| 2026-12-28 | **Two fresh agents read the plan as if they had to build it**, and listed every question, contradiction and mistake | 56 findings, all settled in the documents and the starter. The worst: an old order link emptied today's cart · a late payment without stock was forgotten · giving back a double payment made the driver collect again · the shop would have stayed hidden from search engines · saving an item and placing an order could block each other |
| 2026-12-28 | `.claude/agents/code-reviewer.md`, and the way it is used in PHASES | The client asked for it. Not tried on real code yet: P0-12 |
| 2026-12-28 | Starter brought to version 2 and tested again | 21 tables instead of 27, 669 texts in both languages, tokens of both modes, sample data of six items. 77 tests, 4 browser tests, build without settings. Everything run again after the last change of the schema |
| 2026-12-28 | REQUIREMENTS version 2 | 208 requirements, 10 worked examples checked by a script |
| 2026-12-28 | Preview version 2, loops l to o | Six items, simple cart, bright light mode, four boxes that take turns. **Approved.** Results in [UX-LOOPS](design/UX-LOOPS.md) |
| 2026-12-27 | **Phone first:** preview reworked in three more loops (i, j, k), all documents brought in line | One bar with the next step on every page, white chocolate in light mode, card page, 8 new requirements. Results in [UX-LOOPS](design/UX-LOOPS.md) |
| 2026-12-27 | Last reading of all documents, and the preview made ready for phones that open it inside an app | Every page starts below the control strip, and the strip leaves room for the bar of the app. All checks repeated afterwards: 600 page views and the texts on glass without findings, the whole order tapped through on 4 phones |
| 2026-12-27 | `check-layout.mjs` and `check-glass.mjs` extended | 10 screen sizes that phones really show, rules for phones, both modes. Tried on errors planted on purpose |
| 2026-12-27 | Starter improved and tested again | Schema: who did what in the history, changed delivery time, several orders per device, extras that can be ordered again. Google sign-in for many phones behind one address. The image can be built: two settings files broke it |
| 2026-12-27 | Two independent readers went through the plan, one as the client and the customers, one as a back-end developer | About 50 corrections in the requirements, the pages and the algorithms |
| 2026-12-27 | Rehearsed the first steps of Phase 0 on a full copy of the project folder | Found and fixed three things: Tailwind also read the skill texts (38 instead of 14 KB of styles), the linter wanted to reformat `CLAUDE.md`, and the app in Docker would not have seen the photos added with `npm run dev` |
| 2026-12-27 | `docs/reference/starter`: tested configuration of the whole technology set | 47 tests, 4 browser tests, build without settings. Settings, languages, security headers, sign-in with roles, schema of 27 tables, first migration |
| 2026-12-27 | `docs/reference/check-docs.mjs` | Finds broken links, wrong IDs and requirements without a task |
| 2026-12-27 | Design preview `docs/design/preview.html`, eleven loops | 25 views of 12 pages, both languages and modes. The journey can be tapped through, totals and codes work |
| 2026-12-27 | 13 rendered chocolates in `docs/design/assets` | Made by us, free to use. Stand-ins until the real photos exist |
| 2026-12-27 | `check-layout.mjs`, `check-glass.mjs`, `frame-cutout.mjs` | Measure layout and contrast, prepare photos. Tested, become part of the app in Phases 0 and 1 |
| 2026-12-27 | PRD, REQUIREMENTS (219), ARCHITECTURE, DESIGN, PAGES, UX-LOOPS, PHASES (120 tasks), CLAUDE.md, HANDOFF, this file | |

---

## Decisions log

The lasting technical decisions with their alternatives are in [ARCHITECTURE 22](ARCHITECTURE.md#22-decisions). Assumptions are in [PRD 6](PRD.md#6-assumptions).

| Date | Decision | Why | Impact |
|---|---|---|---|
| 2026-12-29 | The picture of a shared link is a chocolate, also for the shop itself, not the wordmark | The name stands beside it anyway. Letters in a picture need two font files, and the renderer of Next.js cannot write Arabic from right to left | One function for all pictures. The client sees it at gate 1 |
| 2026-12-29 | Unsaved changes in the admin: links, "Sign out", closing and reloading are asked about, the Back button is not | Browsers do not let a page stop the Back button reliably, and keeping half a form somewhere else would need rules for old data | `LeaveGuard`. If it hurts in daily use: keep the fields in `sessionStorage` |
| 2026-12-29 | `font-synthesis: none` for the whole app | IBM Plex Sans Arabic exists in 400 and 500. For 600 the browser smeared the letters to look bolder | Arabic headings of the admin are 500, no further font file |
| 2026-12-29 | **After Phase 1: a public repository, and Phase 2 without waiting** | The client's wish. The skills of other people stay out of it, because most of them do not say that they may be published | P1-15, HANDOFF. All later gates still wait |
| 2026-12-29 | Pages of the shop have no `loading.tsx`. The old page stays and a thin line runs through what was pressed | With it unknown addresses answered 200 instead of 404, the pressed box did not travel, and the sizes of an item came later than its name | `i18n/progress.tsx`, ARCHITECTURE 13, PAGES 1 |
| 2026-12-29 | Our `Link` does not load pages in advance | Every page is built for its request. Asking early brought no page, but 8 requests on the home page, each with a question to the database. The change of the page took the same time without it | `i18n/navigation.tsx` |
| 2026-12-28 | **Client:** all boxes have the same size, 15 pieces | *"dont bother abt the boxes sizes or pieces they will all be the same size 15 piece"* | `BR-30`. No choice of sizes anywhere. Price and stock stand on the item, the table `ProductSize` goes away. Taken for all six items: the two small packs of the samples become boxes too |
| 2026-12-28 | **Client:** orders can be picked up at the branch, without a fee | *"there will be pickup from branch there should be no delivery fee if thats the case"* | `BR-31`, FR-CHK-16, FR-ASE-07. A pickup is an order without address and fee, not a second kind of order: one table, one way through the code, other words. Pickup was excluded before |
| 2026-12-28 | **Client:** nothing is delivered earlier than 24 hours after ordering, the shop says so and the forms check it | *"it takes at least 24 hours to deliver so make sure u put that as an info and validate the forms based on that"* | `BR-11`, FR-ITM-03, FR-CHK-02, the error `SLOT_TOO_SOON`, test T15. The server decides with its own clock, the form only shows what is allowed. "As soon as possible" and delivery on the same day are gone |
| 2026-12-28 | The 24 hours count until the **beginning** of the chosen time | Ordered at 2 pm, "tomorrow from 1 pm to 4 pm" could mean 23 hours. So the earliest is 4 pm to 7 pm | A-18 in PRD 6, `listTimes` |
| 2026-12-28 | A pickup uses the times of the day and 24 hours too, but has its own number of hours in the settings | The client only said it for a delivery. If a pickup may be earlier, it is one number | A-17, asked at the next opportunity |
| 2026-12-28 | Pickup has its own switch, the address alone does not switch it on | Otherwise the owner would have to delete the address to stop pickups, and orders that are waiting would lose the place to go | `offersPickup` in `StoreSettings` |
| 2026-12-28 | An order stores its time as two moments, `dueFrom` and `dueUntil`, instead of a day, minutes and a type | One comparison instead of three cases. Late = `dueUntil` is over | Schema, `whenText`, ARCHITECTURE 6 |
| 2026-12-28 | Every lock is `FOR NO KEY UPDATE`, never `FOR UPDATE` | A new order puts a light lock on its time and its items by itself. With `FOR UPDATE` a pickup and a delivery at the same moment could wait for each other for ever | ARCHITECTURE 7.4, the test "Crossed" in P3A-03 |
| 2026-12-28 | Photos of the shop are AVIF, no second format beside it | A third of the data for cut-outs, 11 to 20% less for other photos, at the same quality, and most customers are on a phone. sharp can write it already, no new package. Of the browsers that understand our CSS only Edge before 121 (January 2024) cannot show it | Sample photos of an older copy are made again by `npm run db:seed` |
| 2026-12-28 | **Client:** the database in Docker must be one that can also run on a server, in case we switch | *"inside the doc container … there should be a database that supports deploying on a server in case we wanted to switch"* | Already so: PostgreSQL in its own container, known to the app only through `DATABASE_URL`. One finished build was started with two databases by changing that setting. New in the plan: P6-06 tries the whole move, P7-01 makes the container optional |
| 2026-12-28 | **Client:** phones first, then every other device | *"the most imp users that will use the app is phone users, so make sure u handle that first and then all the other screens"* | The order stays as it was. Written into P1-10: the layout tool is to go up to 2560 px as promised (it ends at 1920), with folding phones and small tablets, and to want the main action visible without scrolling, except on a phone lying on its side |
| 2026-12-28 | On fine screens the liquid is drawn at its full width, never under 390 px, instead of 0.62 of it | On a phone each step of the ribbon's edge was magnified almost five times and plain to see. Same picture, smooth edge. One picture costs 2.6 times as much, about 2 of 33 ms on a mid-range phone (estimated from this PC) | `engine.ts`, ARCHITECTURE 10.3. P1-13 measures it on real phones |
| 2026-12-28 | The engine never waits for the shader | Asking for the result at once blocked the page for 110 ms | `gpu.ts` looks once per picture whether it is ready |
| 2026-12-28 | Icons are the drawings of the approved preview, the package `lucide-react` is gone | Two sources for the same thing, and nothing used the package | `components/ui/drawings.tsx`, DESIGN 5 |
| 2026-12-28 | Borders are real borders, never shadows, and the focus ring of a filled button has the colour of the text on the page | High contrast mode removes shadows and backgrounds. A ring in the colour of the label was white on white, in the preview too | `parts.css`, found by the reviewer |
| 2026-12-28 | Every small drawing stands on the page once, icons and prices point at it | The dirham symbol alone is 1.5 KB, a page shows it up to thirty times | `components/ui/drawings.tsx` in the root layout |
| 2026-12-28 | Looks that need more than a few classes are spread over several stylesheets | One file for everything would pass our limit of 250 lines | `parts.css`, later `forms.css`, `stage.css`, `frame.css` |
| 2026-12-28 | **Client:** go on with the next phase, Docker comes later | *"its fine continue next phase and will setup docker later on"* | Phase 1 begins before gate 0. P0-08 to P0-10 are done first, because its pages show their photos and items. Gate 0 stays open |
| 2026-12-28 | Until Docker is there, a stand-in database runs from the packages we already have (PGlite, a part of Prisma) | The pages of Phase 1 need items. Nothing is downloaded or added to the project | Only on this PC, see HANDOFF. It is PostgreSQL 17.5 with one shared connection, so nothing about many people at once is proved with it |
| 2026-12-28 | A photo file is opened with the first read and closed when the visitor leaves | A plain file stream stays open for ever when the visitor is gone before the answer begins | `server/storage.ts`, ARCHITECTURE 10.1, two tests |
| 2026-12-28 | Cut-outs may be at most 66% of the frame high, and their shadow runs out softly before the edge | The version from the planning cut the top off upright packs and showed a line where a wide shadow ended | `server/services/photos.ts`, three tests |
| 2026-12-28 | **Client:** the documents, above all HANDOFF, are updated after every step, not only at the end of a session | Their message | CLAUDE.md, HANDOFF, later the skill `update-docs` |
| 2026-12-28 | `showDay` is told what "now" is | It leaves out the year only in this year. A function that reads the clock cannot be tested | `lib/dates.ts`, phase file of Phase 0 |
| 2026-12-28 | A UAE number that lacks digits is refused, although it has a country code | Otherwise "+971 50 123 456" would be taken for a foreign number, and nobody could call the customer | `lib/phone.ts` |
| 2026-12-28 | **Client:** commits never name Claude, Anthropic or another AI tool, neither as author nor in the text. Author is Ayoub Bassem | Their message | Rule in CLAUDE.md. Set for this repository only (`git config user.name`), not for the whole PC |
| 2026-12-28 | **Client:** the code goes to a GitHub repository later, and the whole app runs in containers on a server | Their message | They name the repository. Until then nothing is pushed. The plan already fits: P0-11 and P7-01 |
| 2026-12-28 | **Client:** yes to the repository, `npm ci`, the Docker images and adapting the two skill files | Their message | P0-02, P0-03, P0-11, P0-12 |
| 2026-12-28 | **Client:** the bright version is light mode, the earlier one is dark mode | *"I like this new bright one"* | The look is decided. DESIGN, PRD 7 |
| 2026-12-28 | **Client:** six items, four boxes that take turns on the landing page, a simple cart, less of everything | *"it's too crowded"* | REQUIREMENTS 6 lists what was removed. No categories, no search |
| 2026-12-28 | **Client:** production level with the simplest and cleanest architecture, a reviewer agent after each task for 1 to 2 rounds, very secure, edge cases covered, scalable | Their message | [PHASES, the reviewer](PHASES.md#the-reviewer), ARCHITECTURE 5 and 16 |
| 2026-12-28 | **Client:** another agent builds, this one only plans | Their message | `docs/phases/`, HANDOFF is written to the executor |
| 2026-12-28 | One agent in order is the normal way, lanes are optional | Six items, small code. Merging costs more than it saves | PHASES, "Several agents" |
| 2026-12-28 | Uses of a code are counted from the orders, the table for them and the counter are gone. `stockHeld` is gone too: an order holds its stock as long as it is not cancelled | Every second mark can contradict the first one. Less code in placing, cancelling and bringing back | Schema, ARCHITECTURE 6, 7.4, 7.5 |
| 2026-12-28 | An order is late after the **end** of its delivery time | Otherwise every order for 4 to 7 pm would be late at 4:01 | `dueUntil <= now` |
| 2026-12-28 | Every payment is given back on its own, the order stays paid | BR-29: nobody may collect money twice | ARCHITECTURE 7.8, P4B-02 |
| 2026-12-28 | `compose.prod.yaml` stands alone | Compose adds up the open ports of two files | P7-01 |
| 2026-12-28 | Four grounds instead of five, "Milk" is gone | In the bright mode it looked like "Chocolate" | Enum `Ground`, admin |
| 2026-12-28 | No saved addresses, no extras per item, no categories, no page `/shop` | Nobody needs them with six items | Five tables less |
| 2026-12-28 | The orders page refreshes itself every 15 seconds, no address of its own for news | One part (`Refresh`) does it for shop and admin | P4B-01 |
| 2026-12-28 | Sign-in and password forms use the browser client of Better Auth | Its limits only count requests to `/api/auth`, not calls on the server | P2C-01 |
| 2026-12-27 | **Client:** the mobile layout is the most important thing, because most customers use phones | Their message | NFR-UX-08, definition of done, order of the tests, every gate on a phone |
| 2026-12-27 | One bar at the lower edge with the next step, no row of icons | One hand, one thumb, one next step | DESIGN "Phone first", PAGES 1 |
| 2026-12-27 | Light mode flows in white chocolate, dark mode in dark chocolate | Keeps the white and blush the client chose, and fits the white bars of the iPhone's browser. One ink and one button per mode is less code | DESIGN, two sets of ground colours. confirmed on 2026-12-28 |
| 2026-12-27 | Grounds are called Plain, Milk, Raspberry, Pistachio, Saffron | "Dark" and "Ruby" make no sense when the same ground is white chocolate in light mode | Database enum, admin, PAGES |
| 2026-12-27 | An item remembers when it was saved last. Whoever saves an older version is told and decides | Two open tabs, or the owner on the phone and on the computer, would silently undo each other | `CHANGED_MEANWHILE`, ARCHITECTURE 7.6 |
| 2026-12-27 | The payment page is closed before an unpaid order is let go | Otherwise someone pays for an order that no longer exists | `close(ref)`, ARCHITECTURE 11. Ask each gateway whether it can do this |
| 2026-12-27 | One function marks an order as paid | A payment can come twice, late or after a change of mind | ARCHITECTURE 7.8 |
| 2026-12-27 | Limits per phone number and email are low, per address high | Hundreds of phones in one mobile network can share an address | ARCHITECTURE 15 |
| 2026-12-27 | Guest first inside Instagram, TikTok, Facebook | Google refuses to sign in there | FR-ENT-08 |
| 2026-12-27 | WebKit joins the browser tests in Phase 1 instead of Phase 6 | It is the engine of every iPhone | P1-10, one download, ask before |
| 2026-12-27 | `./uploads` is mounted into the Docker app | Both ways of running share one database, so they must share the photos too | `compose.yaml`. Production uses a volume of its own |
| 2026-12-27 | Tailwind reads only `src` | Otherwise class names from documents and skills end up in the stylesheet | One line in `globals.css` |
| 2026-12-27 | Three lanes at most, one owner per file, one lane per phase may change the database | Merge conflicts and competing migrations cost more than they save | replaced on 2026-12-28, see above |
| 2026-12-27 | The ordering engine (3A) is built before its screens | It is the part that must never be wrong, and the screens depend on it | Order of Phase 3 |
| 2026-12-27 | Cache Components and partial prefetching off | Stock must be right on every visit, and the security policy needs a fresh nonce per page | ARCHITECTURE 13. Look again with the next major version of Next.js |
| 2026-12-27 | Changing the language reloads the page | Language, direction and fonts change together. Without a reload the theme script caused an error | `<a hreflang>` instead of the router |
| 2026-12-27 | House rules are tests | Several agents will work at once. A failing test is noticed | `tests/unit/house-rules.test.ts` |
| 2026-12-27 | Phase 0 starts from a tested folder instead of `create-next-app` | The generator refuses this folder and switches on what we switch off | `docs/reference/starter` |
| 2026-12-27 | The cart is a page, not a layer | One implementation, the Back button works | PAGES 3.4 |
| 2026-12-27 | Neutral technical names (`shop`, `/shop`) | Brand and product changed once already | Database, addresses, package name |
| 2026-12-27 | "Message on the cake" became a name in chocolate | The same wish in the new product | A-01 in PRD 6 |
| 2026-12-27 | Design "Set and Molten". First with a dark stage in both modes, see above for what became of it | The client wanted still items on a moving background, for a luxury chocolate brand | Everything visible. Approved on 2026-12-28 |
| 2026-12-27 | **Client:** the brand is luxury chocolate, inspired by cartier.com: still items, moving background | Their message | Replaced the pastry brand and its design |
| 2026-12-27 | **Client:** simple, not crowded, elegant, a niche glassy look, several loops for journey and design | Their message | NFR-UX-01 to 04, UX-LOOPS |
| 2026-12-27 | **Client:** guest details at checkout · sizes, text, extras · day and time slot · more than 3 pieces = free delivery · chosen emirates, one fee · email and website notifications · owners and staff | Their answers to our questions | [PRD 7](PRD.md#7-confirmed-decisions) |

---

## Failed approaches

| Date | Tried | Why it failed | Instead |
|---|---|---|---|
| 2026-12-29 | Checking a hidden tab with a script that only overwrote `document.hidden` (P1-08) | That tab went on being drawn, so the clock stopped. In a tab that is really hidden nothing is drawn, a style that is set there waits, and the clock ran on. The reviewer found it | Edge itself with two tabs, spoken to directly (`Target.activateTarget`). In the code: `getAnimations()` applies the style at once |
| 2026-12-28 | More sizes of each photo (240 and 720 px) to make the pages faster | The chocolate page went only from 3.0 to 2.8 s | AVIF, 1.5 s, with the same three sizes as before |
| 2026-12-28 | Proving an open file with 20 HEAD requests against the function `GET` alone, then using a `Blob` | Next.js cancels the body after HEAD, so the reason was wrong. The reviewer measured on a finished build: the leak is a visitor who leaves too early, and the `Blob` keeps files open when one leaves in the middle | A generator that opens on the first read. **Measure on the finished app, not on the function** |
| 2026-12-28 | `npx prisma dev --help`, to see what the built-in database offers | Even the help text **downloads** a package of 62 MB into the temp folder of Windows, without asking. Not used, nothing started | The server of `@electric-sql/pglite-socket`, which `npm ci` has already installed |
| 2026-12-28 | `check && git add -A; git commit` in one line | The check failed, `git add` was skipped, but the commit after the `;` ran and saved only half of P0-03. Put right before anything was built on it | `&&` up to the end of the line |
| 2026-12-28 | `TZ=America/New_York npx vitest run` in Git Bash, to prove that nothing depends on the time zone of the PC | Git Bash does not hand a `TZ` with a slash to Windows programs. The tests ran in Dubai time and proved nothing | `process.env.TZ` in `vitest.config.ts`: all tests run in New York, always |
| 2026-12-28 | A shop for 13 items with categories, search, offers and recommendations | The client has six items and called it too crowded | One page with a grid. **Do not bring it back** |
| 2026-12-28 | A cart with subtotal, delivery, VAT and a box around every picture | One of five items was visible | Rows and one total |
| 2026-12-28 | Playing an animation backwards with the same curve | `reverse` also reverses the curve, the box rose with a jerk | A mirrored curve, see DESIGN, traps |
| 2026-12-27 | Pastry design in white and blush ("The Vitrine"), six loops | The client did not like it and changed the brand | "Set and Molten". **Do not bring the old look back** |
| 2026-12-27 | Opening cartier.com by script | The site refuses automated visits. We do not work around that | The client's description, public galleries and case studies. Screenshots from the client are welcome |
| 2026-12-27 | Photos from Unsplash by script | The site refuses automated visits, like Cartier's | [Openverse](https://openverse.org) has an open interface for free photos and worked for the pastry preview. For the chocolate design we rendered our own stills: the idea needs pieces without a background and all in the same light |
| 2026-12-27 | A dark stage in light mode too | On an iPhone the white bar of the browser stood above it like a mistake, and nothing was left of white and blush | White chocolate in light mode |
| 2026-12-27 | Judging the phone at 390 × 844 | That is the glass, not the page. The browser's bars take 180 points, and the sizes of a box fell below the first screen | 390 × 664 and 360 × 600 |
| 2026-12-27 | `justify-content: flex-end` in the phone menu | On a low screen the first links could not be reached | `margin-top: auto` on the first child |
| 2026-12-27 | `scroll-padding-bottom` on every page | Each tap moved the home stage a little | Only on pages that have a bar |
| 2026-12-27 | `stock = stock - quantity` for every size | The database refuses negative stock, so a made-to-order size could never be sold | `CASE WHEN "tracksStock"`, tested |
| 2026-12-27 | The sign-in limit of Better Auth as it is | It counts Google sign-ins per address like passwords: the fourth phone in the same mobile network was refused. Proven by a test | `customRules` in the starter |
| 2026-12-27 | Leaving only `tests` out of the Docker image | `vitest.config.ts` imports from it, the build stopped | It is in `.dockerignore` too |
| 2026-12-27 | Thick bevel on the glass | Looked like plastic | 3 pixels, and the edge strengthens the light behind it |
| 2026-12-27 | Fading the slab in | The glass turns flat for the whole fade | Move it with `transform` |
| 2026-12-27 | Cache Components of Next.js | Cannot work together with a security nonce per page | Pages are built on every request |
| 2026-12-27 | Changing the language without a reload | Script error of the theme package while developing | A plain link |
| 2026-12-27 | Relying on `import 'server-only'` everywhere | Threw an error in scripts and tests | `tsx --conditions=react-server`, and an empty stand-in for Vitest |
| 2026-12-27 | Finished package without extra settings for `sharp` | Started normally, failed at the first photo upload | `outputFileTracingIncludes` in `next.config.ts` |
| 2026-12-27 | Default font fallback of Next.js | Arabic letters appeared in a system font | `adjustFontFallback: false` for the Latin fonts |
| 2026-12-27 | `npm audit fix --force` | Would install Prisma 8, which Better Auth does not support | `overrides` in `package.json` |
| 2026-12-27 | TypeScript 7, Prisma 8, web-push 4 | Not supported by the other packages yet | The versions in ARCHITECTURE 2 |

---

## Not checked yet

Written down so that nobody believes it was.

| What | Checked in |
|---|---|
| `Dockerfile` and `compose.yaml`: written, never run | P0-11 |
| Everything on a real PostgreSQL 18 server. So far a small stand-in with one connection was used, also for the photo service, the sample data and the pages of Phase 1 | P0-05 |
| Files left open by the photo address, on Linux. Measured on Windows: none | P0-11 |
| Several buyers at the same moment: the method is standard, our code for it does not exist yet | P3A-03 |
| **Everything on a real phone:** movement, glass, bars while typing, the iPhone's home line, swiping, the dark behind a dialog up to the edges of the screen, a short message above the keyboard. So far only phone sizes in Edge | P1-13 |
| Safari and Firefox. The client was asked on 2026-12-28 whether WebKit may be downloaded for the tests, there is no answer yet | With their yes, at the latest P6-05 |
| Which apps the shop recognises as "inside Instagram and similar" | P4A-03, P6-05 |
| The statements for payments and statuses in ARCHITECTURE 7.5 and 7.8: thought through and read by a second pair of eyes, not run | P3A-04, P3A-05 |
| Screen readers | P6-04 |
| The Arabic texts, by a native reader | P6-07 |
| A score for the design by someone who did not make it | P1-14 |
| Legal texts, tax, licences: we are not lawyers | P7-05 |

---

## Environment status

| What | State | Note |
|---|---|---|
| Node.js 26.15.0, npm 11.21.3, git 2.56.1 | ✅ Installed | |
| Microsoft Edge | ✅ Installed | Used for browser tests, nothing to download |
| Virtualisation | ✅ Switched on | Needed by Docker |
| WSL | ❌ Missing | [HANDOFF](HANDOFF.md#for-the-client-install-docker) |
| Docker Desktop | ❌ Missing | The same. Installer 4.103.0 in `Downloads\Docker Desktop` |
| Git repository | ✅ Created | Branch `main`, no remote yet |
| `.env` | ✅ Created | On this PC only. Google, Apple and notification keys stay empty until Phase 4 |
| Google sign-in | ⏳ Phase 4 | Free. Until then a demonstration sign-in |
| Browser notification keys (VAPID) | ⏳ Phase 4 | We create them ourselves, free |
| Email service, domain, server | ⏳ Phase 7 | Locally Mailpit catches every email |
| Apple sign-in | ⏳ Phase 7 | Needs a paid membership and a real domain |
| Card gateway | ⏳ Phase 7 | Demonstration until then |

---

## Work log

### Session: 2026-12-28 · Phase 0 begun, up to where Docker is needed

**Done:**
- P0-02, P0-03, P0-04, P0-06, P0-07 and the second half of P0-12, one commit each. Docker Desktop downloaded, not installed.
- Checked early, from a fresh clone: the app builds without any settings and refuses to start with wrong ones.

**Not done, next:** P0-05, as soon as Docker is there. See [HANDOFF](HANDOFF.md).

**Not checked:** everything that needs the database, that is the 7 integration tests, the 4 browser tests and everything in Docker.


### Session: 2026-12-28 · Version 2 approved, plan written for the executor

**Done:**
- Reworked the preview after the client's feedback: six items, a cart that shows its items, a bright light mode, four boxes that take turns. The client approved it.
- Brought the starter to version 2 and tested it again. It is a copy outside the project that was run; the project itself still has no app code.
- Rewrote REQUIREMENTS, PAGES, DESIGN and PHASES, wrote eight phase files, corrected ARCHITECTURE and PRD.
- Created the reviewer agent.

**Not done, next:** P0-01, by the executor agent. See [HANDOFF](HANDOFF.md).


### Session: 2026-12-27 · Planning, design direction, technology check, phone first

**Done:**
- Reworked everything for phones after the client said that most customers will use one: preview, both checks, requirements, pages, design, architecture and phases.
- Turned the brief and eight answers into requirements, business rules with worked examples, page descriptions and a journey.
- Designed and rejected a pastry look with the client, then "Set and Molten" for the chocolate brand. Eleven loops on a clickable preview.
- Built and tested the whole technology set outside the project and saved the result as the starter.
- Split the work into 8 phases and 120 tasks with lanes for several agents.

**Not done, next:**
- Everything in Phase 0. It waits for Docker and the client's yes.

**Decisions made:** see the log above.
