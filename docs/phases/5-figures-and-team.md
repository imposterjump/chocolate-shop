# Phase 5: Figures and team

**Goal:** the owner knows in ten seconds how things are, can take the data away, and decides who works here.
**Read first:** [PAGES 4.2](../PAGES.md#42-dashboard--admin--owner), [4.8, block 6](../PAGES.md#48-settings--adminsettings--owner), [DESIGN, Charts](../DESIGN.md#charts), [ARCHITECTURE 8](../ARCHITECTURE.md#8-sign-in-and-roles), [19](../ARCHITECTURE.md#19-backup-export-moving).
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

In the preview: `dashboard`, `dashboard&table=1`. **Files:** `(panel)/page.tsx`, `components/admin/dashboard/{figures,attention,sales,chart,most-ordered}.tsx`, `lib/chart.ts`, `app/dashboard.css`

1. Period by `?days=14`, links, no script.
2. Numbers are plain text with a word above. On phones "Sales today" large in its own row.
3. **Needs attention** disappears when it is empty. Each line leads to the place where it is fixed. What costs money first: stock, payments to give back, then failed emails. Eight lines stand open, the others fold ("53 more"): a mail server that was down for a day would push everything else off the page.
4. **Chart:** plain boxes in the page, no library ([DESIGN, Charts](../DESIGN.md#charts)). One series in `--chart`, bars up to 24 px with rounded tops, value only on the highest day, time from the start side in both languages. The value of any day for a mouse, for a finger that goes along the chart, and for the arrow keys, where screen readers hear it. **"Show as table"** is a real table.
5. 90 days on a phone: bars per week instead of per day. The server makes both, and the width of the window decides which one is seen.
6. **While orders are paused the dashboard says so** on top, with the way to the switch in the settings. Otherwise an owner forgets it (came up in Phase 3).

**Edge cases:** first day (0 everywhere, `admin.dash.empty`) · one single order · one day with 50 times more than the others · 1,000,000 AED · reduced motion (no growing bars).
**Commit:** `P5A-02 dashboard (FR-ADB-01 to 06)`

### P5A-03 · "84 sold in 61 orders"

In the editor (`admin.edit.figures`): since the beginning, all orders except `CANCELLED` and `AWAITING_PAYMENT`, one query on `OrderItem(productId)`.
**Commit:** `P5A-03 figures on each chocolate (FR-AMN-07)`

### P5A-04 · Export

**File:** `app/api/export/[type]/route.ts` with `orders`, `clients`, `stock`

1. Owner only. `Content-Disposition: attachment; filename="orders-2026-12-28.csv"`, `Cache-Control: no-store`.
2. Orders: one line per item, with the order's data repeated, so that Excel can filter: number, placed, due from, due until, delivery or pickup, branch, status, name, phone, email, emirate, area, address, item, quantity, name in chocolate, extras, price, line total, subtotal, discount, code, delivery, total, VAT, payment, paid. Amounts as `216.00`, times as `2026-12-28 15:10` Dubai time.
3. Read in steps of 1,000 by `id` and stream, so that 50,000 orders do not fill the memory. `toCsv` writes a whole file with its byte order mark: split it here, so that the mark comes once and every step ends with a line break.
4. Names of the columns in the language of the page.
5. The buttons stand on Orders, Clients and Stock.

**Tests:** opens in Excel with correct Arabic (look at it, or check the byte order mark) · a name `=HYPERLINK(…)` becomes text · quotes, commas, line breaks · staff and customers get 404.
**Commit:** `P5A-04 export (FR-EXP-01)`

### P5B-01 · Team

**Read:** [PAGES 4.8, block 6](../PAGES.md#48-settings--adminsettings--owner). In the preview: `settings`. **File:** `services/team.ts`

1. List: name, email, role, `admin.team.isOff`. Each action works at once, not with Save.
2. **Invite:** name, email, role. New person: `auth.api.createUser` without a password, `emailVerified: true`, then the link. The email is `email.invite` as long as the person has no `Account` row with `providerId = 'credential'`, afterwards `email.password`. Both exist since P4C-01: `passwordMail('invite' or 'password', …)` in `notifications/messages.ts`. The email belongs to a customer already: the role changes, the link is sent.
3. **Change the role, switch off:** in one transaction lock all active owners (`SELECT … WHERE role = 'owner' AND NOT banned ORDER BY id FOR NO KEY UPDATE`), count, refuse with `LAST_OWNER`, change. End the person's sessions, remove their devices.
4. **Send a new link:** as "Forgot password".
5. An owner can change themselves only as long as another owner is left. They are asked first.

**Tests: T13** · invited person signs in · switched off: thrown out at once, no notifications any more · invited twice · email in capitals.
**Commit:** `P5B-01 team (FR-ASE-06)`

### P5-01 · Loops 1 to 3

[UX-LOOPS](../design/UX-LOOPS.md) for dashboard, export, team. The question of loop 1: what can go?

### P5-02 · Phase review, gate 5, hand over

Reviewer, gate, `git tag phase-5`, `HANDOFF.md`. Stop. **From here on everything exists.** Phases 6 and 7 add nothing new.

---

## Edge cases

| Situation | Expected | Proof |
|---|---|---|
| Midnight in Dubai is 20:00 UTC | Right day | P5A-01 |
| An order of last month is cancelled today | It disappears from last month's sales. Say so in the owner's guide | Test |
| An item was removed | Still in "Most ordered" and in the export | Test |
| The last owner leaves | Refused | T13 |
| An invited person never answers | Stays in the list, "Send a new password link" | By hand |

## Security

| Threat | Protection | Proof |
|---|---|---|
| Staff reading sales or exports | Owner only | P2C-02 grows |
| Formulas in the export | Apostrophe | P5A-04 |
| Staff making themselves owner | Only `services/team.ts` changes roles, owner only | T9, P5B-01 |
| Exported personal data in caches | `no-store` | Reviewer |

## Ready for many

All figures come from eight queries, however long the shop has been open. **Measured on 2026-12-30** with 50,131 orders, for 90 days: numbers and chart 9 ms, most ordered 43 ms, needs attention 72 ms, all together 78 ms, because the page asks everything at the same time. The slowest are the payments to give back: every paid payment is compared with its order, so this one grows with the years. If the dashboard ever becomes slow, a table with one row per day is the next step, not before.

## Gate 5

The owner opens the dashboard on their phone and says in ten seconds what was sold today and what needs attention. They export the orders and open them in Excel. They invite somebody, who signs in and sees only Orders and Stock.

## Traps

- The dates below the bars are written on the server. A browser may write the same date in another way, and React would find what it does not expect.
- Left and right on the keyboard are mirrored in Arabic in one browser and not in the other. Up, down, Home and End are the same everywhere, so the test uses those.
- `date_trunc` in UTC gives the wrong day between 20:00 and 24:00 UTC.
- `SUM` comes back as `BigInt` or text. Convert once, in the query.
