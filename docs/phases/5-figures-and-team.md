# Phase 5: Figures and team

**Goal:** the owner knows in ten seconds how things are, can take the data away, and decides who works here.
**Read first:** [PAGES 4.2](../PAGES.md#42-dashboard--admin--owner), [4.8, block 7](../PAGES.md#48-settings--adminsettings--owner), [DESIGN, Charts](../DESIGN.md#charts), [ARCHITECTURE 8](../ARCHITECTURE.md#8-sign-in-and-roles), [19](../ARCHITECTURE.md#19-backup-export-moving).
**Skills:** `dataviz` **before the first line of chart code**.

**Contents:** [Tasks](#tasks) · [Edge cases](#edge-cases) · [Security](#security) · [Ready for many](#ready-for-many) · [Gate 5](#gate-5) · [Traps](#traps)

---

## Tasks

### P5-00 · A public address for the phone

The client is not at this PC and wants to try the real shop on their phone, as the owner and as a customer, without anybody pressing something here. **Files:** `scripts/phone.mjs`, `compose.phone.yaml`, `src/proxy.ts`

1. `npm run phone` lays `compose.phone.yaml` over `compose.yaml` and starts a copy with its own database, photos, mailbox and passwords. So nobody can break the project with it, and the work on the project does not disturb whoever tries it.
2. **No port of this PC is opened.** Two tunnels of Cloudflare, which need no account, connect outwards and give the shop and the mailbox an address with HTTPS each.
3. The mailbox asks for the name and the password of the owner: the links in its emails open the admin.
4. `APP_ENV=staging`: real limits, no search engine, the demonstration payment and the sample customer work.
5. An update changes the tables first and replaces the running shop only when that has worked. Only an empty shop gets the samples, so that nothing comes back that somebody has changed or removed.
6. Pages tell a CDN to leave them alone, otherwise Cloudflare changes them, see the traps in [ARCHITECTURE 18](../ARCHITECTURE.md#18-docker-and-commands).

**Commit:** `P5-00 a public address to try the shop on a phone`

### P5A-01 · Queries for the figures

**Since [P5C-09](5c-first-feedback.md#p5c-09--the-dashboard-in-cream-cards)** the periods are other ones, `getMostOrdered` is `getSold` with photo and stock, the clients are those of the period, and "Needs attention" begins with late orders. The rules 1, 4 and 5 still hold. Of rule 2 the one question for all numbers does, but the average is in whole dirhams now, and "Orders" are all of the period, also cancelled and unpaid ones, as in the list they lead to.

**Files:** `server/queries/reports.ts`, `scripts/fill.ts`, `tests/integration/reports.test.ts`

```ts
type Period = 14 | 30 | 90;            // days, today included
getFigures(period, now)                // { days: { day, fils, orders }[]; today: { fils, orders }; fils; orders; averageFils; clients; newClients; inStatus(status) }
getMostOrdered(period, now)            // { id; nameEn; nameAr; sold; orders; fils }[], all items, also those with 0. fils: boxes and extras, before the discount of the order, without delivery
getAttention(now)                      // { stock: { id, nameEn, nameAr, stock }[]; mails: number[], the numbers of the orders; refunds }
```

1. **Sales** = `totalFils` of orders that are neither `CANCELLED` nor `AWAITING_PAYMENT`, by the Dubai day of `placedAt`. In SQL: `("placedAt" + interval '4 hours')::date`, because the column holds UTC. The filter uses `placedAt` itself (`>=` start of the first day), so that the index works.
2. **All numbers on top and the days of the chart come from one question**, so they never disagree, also when an order arrives in between. Every day is there, also those with 0. Average = sales ÷ orders, rounded to 25 fils, 0 without orders. `inStatus` counts the orders of the period, so together they are the number of orders above, and the cancelled and unpaid ones beside it.
3. `clients` are all clients, `newClients` those with `createdAt` in the period: the same as on the page Clients (`countClients`), so that the two never disagree. Both count whole days in Dubai.
4. **Attention:** items at or below their warning level, sold out first · failed emails of the last 14 days, as `toSendAgain` finds them: without a later success of the same `message`, and only as long as it is still true. Not for delivered orders: they have their box, and nobody could settle it any more · payments to give back as defined in [7.8](../ARCHITECTURE.md#78-a-payment-arrives), that is `listRefunds()` in `queries/payments.ts`.
5. **Measured** on the database that `npm run db:fill` makes: 50,000 orders over 12 months with everything that belongs to them, in `fill_test`, never in another one. Expected: each query under 100 ms. The results stand under [Ready for many](#ready-for-many). A partial index finds the few failed messages (`OrderEvent_failed_idx`). One for paid payments was tried and left out, it saves nothing.

**Tests:** order at 23:59 and at 00:01 Dubai time · cancelled and unpaid do not count · an order brought back counts again, on its first day · empty database · days without orders · sold and "in how many orders" with two lines of the same item in one order.
**Commit:** `P5A-01 queries for the figures (FR-ADB-01, 04, 05)`

### P5A-02 · Dashboard

**Since [P5C-09](5c-first-feedback.md#p5c-09--the-dashboard-in-cream-cards)** in cream cards, see [PAGES 4.2](../PAGES.md#42-dashboard--admin--owner). What follows is how it was before.

In the preview: `dashboard`, `dashboard&table=1`. **Files:** `(panel)/page.tsx`, `components/admin/dashboard/{figures,attention,sales,chart,most-ordered}.tsx`, `lib/chart.ts`, `app/dashboard.css`

1. Period by `?days=14`, links, no script.
2. Numbers are plain text with a word above. On phones "Sales today" large in its own row.
3. **Needs attention** disappears when it is empty. Each line leads to the place where it is fixed. What costs money first: stock, payments to give back, then failed emails. Eight lines stand open, the others fold ("53 more"): a mail server that was down for a day would push everything else off the page.
4. **Chart:** plain boxes in the page, no library ([DESIGN, Charts](../DESIGN.md#charts)). One series in `--chart`, bars up to 24 px with rounded tops, value only on the highest day, time from the start side in both languages. The value of any day for a mouse, for a finger that goes along the chart, and for the arrow keys, where screen readers hear it. **"Show as table"** is a real table.
5. 90 days on a phone: bars per week instead of per day. The server makes both, and the width of the window decides which one is seen.
6. **While orders are paused the dashboard says so** on top, with the way to the switch in the settings. Otherwise an owner forgets it (came up in Phase 3).

**Edge cases:** first day (0 everywhere, `admin.dash.empty`) · one single order · one day with 50 times more than the others · 1,000,000 AED · reduced motion (no growing bars).
**Commit:** `P5A-02 dashboard (FR-ADB-01 to 06)`

### P5A-03 · "84 sold so far, in 61 orders"

In the editor (`admin.edit.figures`): since the beginning, all orders except `CANCELLED` and `AWAITING_PAYMENT`, one query on `OrderItem(productId)`.
**Commit:** `P5A-03 figures on each chocolate (FR-AMN-07)`

### P5A-04 · Export

**Files:** `app/api/export/[type]/route.ts` with `orders`, `clients`, `stock` · `server/queries/export.ts`, which columns · `server/excel.ts` and `server/zip.ts`, how such a file is written · `components/admin/export.tsx`, the link

1. Owner only, everybody else gets 403 and a sentence. Nobody is sent to the sign-in: the link has `download`, so that a page with something unsaved is not left, and the browser would store the sign-in as a file. `Content-Disposition: attachment; filename="orders-2026-12-28.xlsx"`, `Cache-Control: no-store`. The log says which file and to whom, never what is in it.
2. **A real Excel file, not the CSV that was planned.** Where Windows is set to Arabic, Excel expects semicolons, and a CSV with commas opens in one single column. A file of Excel is a zip archive with a few pages of XML, and Node.js can compress, so no package is needed.
3. **Orders** has two sheets. One line for each order: number, placed, status, due from, due until, delivered, cancelled, delivery or pickup, branch, name, phone, email, recipient, address, note for the driver, subtotal, discount, code, delivery, total, sales, VAT, payment, paid. And one line for each chocolate in it: number, placed, status, chocolate, boxes, name in chocolate, extras, price, price of the extras, total, sales. On one sheet the total of an order with two chocolates would count twice. **"Sales" is the total without the cancelled and the unpaid ones,** so its sum is the one of the dashboard. What a sale is stands once, in `queries/shop.ts`. **Clients:** as on their page, with the time since when. **Stock:** every chocolate, also the hidden and the removed ones.
4. Amounts are numbers, times are dates in Dubai time, phone numbers and whatever customers typed are text. Titles in the language of the page, in Arabic from right to left. The titles stay in sight and have the arrows to sort and filter. For these Excel needs a hidden name (`_xlnm._FilterDatabase`), without it some versions crash when somebody sorts.
5. Read in steps of 1,000 by `id`, up to the moment when the file was asked for, and only what is compressed already stays in memory. The answer begins when the file is ready: an error never looks like half a file.
6. The links stand on Orders, Clients and Stock.

**Measured** in the finished app with 50,131 orders and 64,000 chocolates in them: 5.6 MB in 4 seconds, meanwhile others wait 0.1 s at most. It also runs through when the app may only use 160 MB.
**Tests:** the files are taken apart again by a reader of their own: every column · Arabic · `=HYPERLINK(…)`, quotes, line breaks and characters that XML does not know · 1,001 orders and 1,001 clients, nobody missing and nobody twice · what the log says · the database fails · only the owner. In the browser: an unsaved number stays. By hand: every page of the files against the official schema (ISO 29500), `docs/reference/check-excel.ps1`.
**Commit:** `P5A-04 export (FR-EXP-01)`

### P5B-01 · Team

**Read:** [PAGES 4.8, block 7](../PAGES.md#48-settings--adminsettings--owner). In the preview: `settings`. **Files:** `services/team.ts`, `actions/admin/team.ts`, `getSettingsToEdit` in `queries/settings.ts`, `components/admin/settings/{team,invite}.tsx`

1. List: name, email, role, and whether somebody is switched off or has not chosen a password yet. Each action works at once, not with Save, and what is typed above and not saved yet stays.
2. **Invite:** name, email, role. New person: `auth.api.createUser` without a password, `emailVerified: true`, then the link. The email is `email.invite` as long as the person has no `Account` row with `providerId = 'credential'`, afterwards `email.password`. Both exist since P4C-01: `passwordMail('invite' or 'password', …)` in `notifications/messages.ts`. The email belongs to a customer already, or to somebody who was switched off: the role changes and the link is sent. A customer keeps their own name, somebody who was switched off gets the typed one. Whoever is in the team already, oneself too: one more link, and nothing changes.
3. **Change the role, switch off:** in one transaction lock `StoreSettings`, so that one change comes after the other, count the other owners who are switched on **and have a password**, refuse with `LAST_OWNER` if there is none, change. An owner who was only invited does not count: with a slip in that address nobody could enter as an owner any more. End the person's sessions. **Their devices stay**, against the first plan: `tellTeam` asks each time who belongs to the team, and a removed device would leave a switch in that browser that says "on" while nothing comes.
4. **Send a new link:** as "Forgot password". Not for whoever is switched off, they could do nothing with it. **Take back an invitation** that nobody has answered: it can have gone to the wrong address.
5. An owner can change themselves only as long as another owner is left. They are asked first, and signed out then.
6. **The addresses of the library manage nobody any more**, for an owner neither ([ARCHITECTURE 8](../ARCHITECTURE.md#8-sign-in-and-roles)). They would let the last owner go. The browser tests made their accounts that way, now they write them into the database.

**Tests: T13** · an owner who was only invited does not count · while one answer is on its way, the other buttons work · invited person signs in · switched off: thrown out at once, no notifications any more (`devices.test.ts`) · invited twice · email in capitals · the own email · a customer who works here from now on.
**Commit:** `P5B-01 team (FR-ASE-06)`

### P5-01 · Loops 1 to 3

[UX-LOOPS](../design/UX-LOOPS.md) for dashboard, export, team. The question of loop 1: what can go? What they changed stands there.

### P5-02 · Phase review, gate 5, hand over

Reviewer, gate, `git tag phase-5`, `HANDOFF.md`. **Then [Phase 5C](5c-first-feedback.md) without asking again,** that is the word of the client. Phase 6 waits for their yes.

---

## Edge cases

| Situation | Expected | Proof |
|---|---|---|
| Midnight in Dubai is 20:00 UTC | Right day | P5A-01 |
| An order of last month is cancelled today | It disappears from last month's sales. Say so in the owner's guide | Test |
| An item was removed | Still in "Most ordered" and in the export | Test |
| The last owner who can sign in leaves, also by inviting themselves as staff, also when another one was only invited | Refused, or nothing changes | T13 |
| An invited person never answers | Stays in the list with "Send a new password link" and "Take back the invitation" | Test |
| A slip in the address of an invitation | Taken back: the link leads nowhere, nobody is left behind, a customer is a customer again | Test |
| An owner presses "Make staff" twice | They are staff. The button rests, the opposite stands in its place | Test |
| The sign-in ends while somebody types in the admin | "You are signed out", what was typed stays | Test |

## Security

| Threat | Protection | Proof |
|---|---|---|
| Staff reading sales or exports | Owner only | P2C-02 grows |
| Formulas in the export | Every text is marked as text, and no formula is ever written | P5A-04 |
| Staff making themselves owner | Only `services/team.ts` changes roles, owner only | T9, P5B-01 |
| Exported personal data in caches | `no-store` | Reviewer |

## Ready for many

**Since P5C-09** the page asks twelve questions, whichever time is chosen and however long the shop has been open. **Measured on 2026-12-30** with 50,131 orders: numbers and chart 4 ms (today) to 29 ms (all), the chocolates 3 to 82 ms, needs attention 78 to 96 ms, all together 76 to 92 ms.

Before: all figures come from eight queries, however long the shop has been open. **Measured on 2026-12-30** with 50,131 orders, for 90 days: numbers and chart 9 ms, most ordered 43 ms, needs attention 72 ms, all together 78 ms, because the page asks everything at the same time. The slowest are the payments to give back: every paid payment is compared with its order, so this one grows with the years. If the dashboard ever becomes slow, a table with one row per day is the next step, not before.

## Gate 5

The owner opens the dashboard on their phone and says in ten seconds what was sold today and what needs attention. They export the orders, open them in Excel and **sort by a column** (no Excel on this PC, nobody has tried it). They invite somebody, who signs in and sees only Orders and Stock.

## Traps

- The dates below the bars are written on the server. A browser may write the same date in another way, and React would find what it does not expect.
- Left and right on the keyboard are mirrored in Arabic in one browser and not in the other. Up, down, Home and End are the same everywhere, so the test uses those.
- `date_trunc` in UTC gives the wrong day between 20:00 and 24:00 UTC.
- `SUM` comes back as `BigInt` or text. Convert once, in the query.
