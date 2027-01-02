# System architecture

How the shop is built, and why. Read [CLAUDE.md](../CLAUDE.md) first for the working rules. What the product must do is in [REQUIREMENTS.md](REQUIREMENTS.md); IDs such as `BR-04` or `FR-CHK-03` point there.

Facts marked **checked** were verified on 2026-12-27 and 28 in a running test app, the library source, the npm registry or the official documentation. Anything marked **draft** has not been run yet.

**The configuration is not a guess.** All versions below were installed, built and run together, and the result was moved into this project in Phase 0: settings, languages, security headers, sign-in with roles, database schema with its first migration, linter, tests. It passed 77 tests and 4 browser tests before, builds without any settings (as Docker does) and opens in both languages. The documents call it "the starter".

**Contents:** [1 Overview](#1-overview) · [2 Technology](#2-technology) · [3 What runs where](#3-what-runs-where) · [4 Folders](#4-folders) · [5 Code rules](#5-code-rules) · [6 Data model](#6-data-model) · [7 Core algorithms](#7-core-algorithms) · [8 Sign-in and roles](#8-sign-in-and-roles) · [9 Languages, numbers, dates](#9-languages-numbers-dates) · [10 Photos](#10-photos) · [11 Payments](#11-payments) · [12 Notifications](#12-notifications) · [13 Freshness](#13-freshness) · [14 Background work](#14-background-work) · [15 Security](#15-security) · [16 Scaling](#16-scaling) · [17 Configuration](#17-configuration) · [18 Docker and commands](#18-docker-and-commands) · [19 Backup, export, moving](#19-backup-export-moving) · [20 Testing](#20-testing) · [21 Sample data](#21-sample-data) · [22 Decisions](#22-decisions)

---

## 1. Overview

**The aim: production level, with the simplest and cleanest architecture that reaches it.** The shop has six items and one kitchen. The code should look like it. What must never be simplified is money, stock, access and personal data.

One Next.js application serves both the shop and the admin. One PostgreSQL database holds everything. Photos sit in a folder. That is the whole system.

```mermaid
flowchart LR
  subgraph Browser
    C[Customer<br/>phone or laptop]
    T[Team<br/>owner or staff]
  end
  subgraph Docker
    P[Caddy<br/>HTTPS, production only]
    A[Next.js app<br/>shop + admin]
    D[(PostgreSQL)]
    U[/Photo folder/]
    M[Mailpit<br/>local email inbox]
  end
  G[Google / Apple<br/>sign-in]
  S[Email service<br/>production]
  W[Browser push services]
  K[Card gateway<br/>demo now, real later]
  C --> P --> A
  T --> P
  A --> D
  A --> U
  A -.local.-> M
  A -.production.-> S
  A --> G
  A --> W
  A --> K
```

Three properties matter most:

- **Simple.** One codebase, one language, one deploy. A request passes through at most four files: page or action, service, rule, database. No separate API server, no queue, no cache server. Each of those can be added later; none is needed now.
- **Stateless app.** Sessions, rate limits and orders live in the database, photos behind a small storage interface. A second copy of the app can start at any time.
- **Portable.** The same Docker image runs on this PC, a rented server or a cloud service. Only environment variables change.

---

## 2. Technology

Install exactly these versions (`npm i -E`). Do not use `@latest`: two of these packages have a newer release that breaks the set.

| Tool | Version | Why this one | Watch out |
|---|---|---|---|
| Node.js | 26 LTS (`node:26-alpine`) | Current long-term version, supported until April 2029 | |
| Next.js | 16.5.3 | Pages and server code in one tool | Newer than most training data. **Read the guide in `node_modules/next/dist/docs/` before using an API from memory.** `middleware.ts` is now `proxy.ts`. Cache Components are switched off, see [section 13](#13-freshness) |
| React | 19.3.1 | Comes with Next.js; `ViewTransition` works without any setting (**checked**) | The browser's Back button never animates, React skips it on purpose |
| TypeScript | **6.0.3** | Catches mistakes before running | **Not 7.x.** Next.js supports 7 only behind an experimental flag |
| Tailwind CSS | 4.3.5 with `@tailwindcss/turbopack` 4.3.5 | Styling from design tokens | Connected in `next.config.ts`; older guides use PostCSS, we do not. Tokens live in CSS (`@theme`), there is no config file. `source("..")` in `globals.css` limits it to `src`; without it, it also reads `docs` and the skills, and the stylesheet more than doubles (**checked**) |
| PostgreSQL | 18 (`postgres:18-alpine`) | Reliable, free, available from every cloud provider | Mount the volume at `/var/lib/postgresql`, **not** `/var/lib/postgresql/data`. **Not older than 18:** the search needs its collation `pg_unicode_fast` ([9](#9-languages-numbers-dates)), and `server/db.ts` the setting `transaction_timeout`, which came with 17 |
| Prisma | **7.10.1**: `prisma`, `@prisma/client`, `@prisma/adapter-pg` | Typed database access and migrations | **Not 8.x.** `npm i prisma` installs 8.0.1 while the client is still 7.10.1, and Better Auth supports only 5 to 7 |
| Better Auth | 1.7.32 | Google, Apple and password sign-in, sessions in our database | See [section 8](#8-sign-in-and-roles) |
| next-intl | 4.17.5 | Arabic and English texts, plurals, dates | |
| next-themes | 0.4.6 | Light and dark mode without a flash | Pass the CSP nonce |
| Base UI (`@base-ui/react`) | 1.10.0 | Unstyled, accessible dialogs, drawers, selects, toasts; knows right-to-left | Wrap the app in its `DirectionProvider` |
| zod | 4.6.7 | One schema validates a form and types the data | |
| sharp | 0.35.6 | Resizes and re-encodes photos | No HEIC support, see [section 10](#10-photos) |
| nodemailer | 11.4.1 | Email through any SMTP server | |
| web-push | **3.6.7** with `@types/web-push` 3.6.4 | Browser notifications | 4.0.0 came out in November 2026 without matching types |
| pino | 10.4.0 | Structured logs | |
| server-only | 0.0.1 | Stops server code from reaching the browser | Also stops scripts and tests unless they are told, see [section 5](#5-code-rules) |

Development only: `@biomejs/biome` 2.6.12 (format and lint), `vitest` 5.1.2, `@playwright/test` 1.66.1, `@axe-core/playwright` 4.14.1, `tsx` 4.23.16, `@types/node` 26.6.12, `@types/react` 19.3.4, `@types/react-dom` 19.3.0, `@types/nodemailer` 8.0.2.

**Security notices.** `npm audit` finds nothing (**checked**), because `package.json` replaces two inner packages of the Prisma command line tool with patched versions (`overrides`: `effect` 3.22.6, `mysql2` 3.27.0). **Never run `npm audit fix --force`:** it installs Prisma 8 and breaks the set. npm also says that install scripts of some packages were not run. That is fine, everything was tested without them.

**Left out on purpose:** Redis, a message queue, GraphQL, tRPC, a state library, a form library, a UI kit with its own look, an animation library, a WebGL or 3D library (the moving ground is one small shader, see [10.3](#103-the-moving-ground)), a chart library (the bars are plain boxes, `components/admin/dashboard/`), an email template library, microservices. If a task seems to need one, write down why in [PROGRESS.md](PROGRESS.md) and ask first.

`motion` 15.0.3 may be added for one thing only: dragging photos into order in the admin, and only if plain pointer events turn out worse.

---

## 3. What runs where

| Service | Everyday development | Full local demo | Production |
|---|---|---|---|
| App | `npm run dev` on Windows, port 3000 | Docker, port 3000 | Docker, behind Caddy |
| PostgreSQL 18 | Docker, port 5432 | Docker | Docker, or a managed cloud database |
| Email | Mailpit in Docker, inbox at `localhost:8025` | Mailpit | A real SMTP service |
| Photos | `./uploads` | The same `./uploads`, mounted into the container | Docker volume, later S3-compatible storage |
| HTTPS | none | none | Caddy, automatic certificates |

Development runs the app outside Docker because file watching across Windows and Docker is slow.

---

## 4. Folders

```
CLAUDE.md                     rules for every agent, loaded automatically
.claude/agents/code-reviewer.md   the reviewer that checks every task
compose.yaml                  database + mail; the whole system with --profile app
compose.phone.yaml            laid over it by `npm run phone`: a copy with a public address
compose.prod.yaml  compose.caddy.yaml  Caddyfile   the server: HTTPS, no open port but Caddy's (docs/SERVER.md)
Dockerfile   .env.example   biome.json   next.config.ts   prisma.config.ts
docs/                         this folder
messages/en/*.json  ar/*.json one file per area: common, errors, home, list, item, cart, checkout, order, account, info, email, admin
prisma/                       schema.prisma, migrations/, sample-data.ts, seed.ts, photos/
scripts/                      ensure-owner, start, pages, open, inspect, shots, check-layout, check-glass, check-speed, icons, ground, load, load-orders, sample-order, fill, phone, backup.sh, restore.sh, nightly.sh
tests/unit  integration  e2e
src/
  proxy.ts                    language redirect + security headers. Never the only access check
  instrumentation.ts          loads server/start.ts once, when the server starts
  app/
    globals.css  parts.css …  the tokens, and beside them the looks that need more than a few classes
    [locale]/layout.tsx       <html lang dir>, fonts, theme, providers
    [locale]/(shop)/          page, shop, shop/[slug], cart, orders, orders/[token], sign-in, account, about,
                              refunds, privacy, terms
    [locale]/(checkout)/      checkout, checkout/pay/[token]: with only the way back and the name of the shop
    [locale]/admin/(sign-in)/ login, forgot, reset
    [locale]/admin/(panel)/   page (dashboard), orders, clients, stock, items, codes, settings
    [locale]/style/           all parts of the design, not in production
    api/auth/[...all]/        Better Auth
    api/health/  api/uploads/  api/payments/webhook/  api/export/[type]/
    media/[...key]/route.ts   serves photos
    manifest.ts  sitemap.ts  robots.ts  icon.svg and the pictures made from it
    admin.webmanifest/        the same manifest for the admin: on a home screen it opens /admin, not the shop
  components/stage/           Ground, Stage, Piece, Boxes: the moving part of the design, nothing else
  components/ui/              Button, Field, Price, Photo, Dialog, Menu, Toast ... no business rules
  components/shop/            header, footer, and everything of one page in its own folder
  components/admin/           frame, its pages, table, save bar, the question before leaving
  server/
    db.ts  auth.ts  session.ts  storage.ts  share-picture.ts  log.ts
    excel.ts  zip.ts          the files of the export
    start.ts                  checks the environment, starts the minute timer
    rules/                    pure functions, one file per topic, for example totals, times, codes, stock. No database, no clock
    queries/                  read-only database functions, one file per area
    services/                 change things, one file per topic, for example quote, orders, status, payments, stock. once: a save that comes twice
    actions/                  Server Actions of the shop, one file per page
    actions/admin/            Server Actions of the team, one file per page. Giving a code to a client is in codes
    payments/                 provider.ts (interface), demo.ts
    notifications/            messages.ts (what an email says), layout.ts (how it looks), mail.ts, push.ts, send.ts (who hears what), later.ts
  lib/                        small helpers that server and browser share, one file per topic; ground/
  i18n/                       languages, text areas, Link and useRouter that keep the language
  generated/prisma/           generated, git-ignored
public/                       icons, sw.js
```

**Never run `create-next-app` here.** The project began with the starter instead. The folder name contains spaces and the folder already has files, so `create-next-app` refuses it, and its defaults differ from our set.

**Neutral names.** `shop` in `package.json`, `compose.yaml` and for the database, `/shop/<item>` as address. The brand name is not final and must not appear in technical names.

---

## 5. Code rules

**The aim, in the client's words:** *"production level, but with the most simple and clean architecture at the same time … this website is not complicated at all, and it needs to be very secure, and the edge cases should be covered, and it should be scalable."* So: few parts, each doing one thing, and no shortcut where money, stock or access is concerned.

```mermaid
flowchart LR
  Page[Page or component] -->|reads| Q[queries/]
  Form[Form or button] -->|submits| Act[actions/<br/>role + zod]
  Act --> Svc[services/<br/>change things]
  Svc --> R[rules/<br/>pure]
  Svc --> DB[(database)]
  Q --> DB
```

1. **Pages read through `queries/`, change things through `actions/`.** No Prisma import outside `src/server`. Put `import 'server-only'` at the top of every file in `src/server`, except files that start with `'use server'`. The one exception: the cart lives in the browser, so its prices are read through the action `getQuote`.
2. **An action is one line of wiring:** role, zod schema, service. Two small helpers do it, so nobody can forget the check:

```ts
// server/actions/wire.ts   (no 'use server' here: it is a helper)
teamAction(name, role: 'staff' | 'owner', schema, (input, { user, now }) => Promise<Result<T>>)   // wrong role: NOT_ALLOWED, before anything is read. The name is for the log
shopAction(name, schema, (input, { now }) => Promise<Result<T>>)                             // open to everybody. Who calls is asked by the actions that count it: `addressOfVisitor()`
// server/actions/admin/stock.ts
'use server';
export const saveStock = teamAction('saveStock', 'staff', StockInput, (input, { now }) => adjustStock(db, input, now));
```

3. **Rules are pure functions** in `server/rules`: data in, data out. They never read the clock or the database; `now` is passed in. That is why they can be tested completely.
4. **Services change things** and take a database client as first argument, so a test can call them directly. A service that needs several writes uses one transaction.
5. **Money is integer fils everywhere.** Only `lib/money.ts` and the `Price` component turn it into dirhams.
6. **The browser is never trusted** for prices, totals, stock, roles or payment results.
7. **Expected problems are returned, not thrown:**

```ts
// lib/result.ts
import type errors from '../../messages/en/errors.json';
export type ErrorCode = keyof typeof errors;                       // a code without a text does not compile
export type Failure = { code: ErrorCode; field?: string; details?: Record<string, string | number> };
export type Result<T = void> = { ok: true; data: T } | { ok: false; error: Failure };
export const ok, fail                                              // two one-line helpers
export class Refusal extends Error { constructor(readonly failure: Failure) }
export const settle = async <T>(work: () => Promise<T>): Promise<Result<T>>   // runs a transaction, turns a Refusal into a Result
```

   **Inside a transaction it is the other way round.** Returning there would keep what was already written, for example the first of two items taken from stock. So a service throws `new Refusal({ code })` inside `$transaction`, which undoes everything, and `settle` turns it into a `Result` just outside. Only `Refusal` is caught there; every other error goes up and is logged.

8. **Server Components by default.** Add `'use client'` only to the smallest part that needs it.
9. **Files stay short.** Above about 250 lines, split by responsibility.
10. **No Route Handler where an action works.** Route Handlers exist only for sign-in, health, uploads, photos, the payment webhook and the export.
11. **No file imports itself in a circle.** The build orders the parts differently from the tests, so only the build breaks. Biome refuses it (`noImportCycles`). That is why the whole order with everything in it is read in `queries/whole-order.ts`, and why `notifications/later.ts` loads what sends only when something is sent.

12. **A page can be used before it has started.** Between the first picture and the start of React somebody already types, ticks and scrolls, on a slow phone for seconds. A field that keeps its value in React takes over what already stands in it (`lib/typed-early.ts`), and nothing scrolls or focuses on arrival unless a link was pressed. `tests/e2e/slow.ts` holds the scripts back, so that a test can type in between.

### How simple is simple enough

The reviewer asks these questions about every task:

| Question | If the answer is no |
|---|---|
| Could someone new read this file once and change it safely? | Shorten it, name things after what they are |
| Is every function, option and parameter used today? | Delete it. No "for later" |
| Is there only one way to do this in the project? | Use the part that exists |
| Would three plain lines do instead of the abstraction? | Write the three lines. A helper needs at least three users, or it protects against a mistake |
| Does the comment say *why*? | Delete comments that repeat the code |
| Is it as strict as it must be about money, stock, access and personal data? | Here simple never means less checking |

**Not wanted:** classes for services, dependency injection, repositories around Prisma, a base component with ten options, generic CRUD helpers, global state libraries, event buses, feature flags, a config for things that never change, `useEffect` for something the server can do, `try/catch` around everything.

### What the checks catch by themselves

`npm run check` stops all of this, so neither the builder nor the reviewer has to look for it:

| Mistake | Caught by |
|---|---|
| Prisma imported in a page or component, `next/link` instead of our `Link` | Biome `noRestrictedImports` |
| A text written directly into a component | Biome `noJsxLiterals` |
| `process.env` outside `lib/env.ts`, `console.log`, a forgotten `await`, a plain `<img>` outside `Photo`, a file above 250 lines | Biome |
| `ml-4`, `text-left` and other classes that are wrong in Arabic, rounded corners and pills, raw colour values, `NEXT_PUBLIC_`, `'use server'` outside `server/actions` | `tests/unit/house-rules.test.ts` |
| A text that is missing in one language, different placeholders or tags, an Arabic plural without all six forms, a text that cannot be shown | `tests/unit/texts.test.ts` |
| A bar or a piece of the dashboard that is lost on its card, or two that look alike | `tests/unit/colours.test.ts` |
| A text key or an error code that does not exist | TypeScript |
| A page or an action of the admin without a role check | `tests/integration/access.test.ts` |

A real exception gets `// rule-ok: <reason>` on the same line (house rules) or a Biome suppression with a reason. Never switch a rule off. **Known exceptions, all of them:** radio buttons are round · one selector in `forms.css` that the order rule compares with an element it can never be · `!important` in `globals.css`, where "no movement" has to win over everything · `gl.useProgram`, which the linter takes for a hook, and the hidden canvas of the ground, which nobody can focus · the sign of Google has its own colours (`drawings.tsx`) · `api/uploads` and `api/payments/webhook` take the database itself, because they are wired like an action · `themeColor` and `global-error` need raw colours, because no stylesheet reaches them · JSON-LD (P2B-05) · the page `/style`.

### Contracts

Agreed in Phase 0 (`P0-07`, changed in `P0-14` for pickup, 24 hours and one size, and in `P3A-00` for several branches), so that later phases fit together. Names and shapes are fixed; add a field when it is needed, do not rename.

```ts
// rules/ : pure
calculateTotals(input: PricingInput): Totals                                            // rules/totals.ts
listTimes(input: TimesInput): Times                                                     // rules/times.ts, for a delivery and for a pickup
checkTime(times: Times, when: When): 'SLOT_UNAVAILABLE' | 'SLOT_FULL' | 'SLOT_TOO_SOON' | null   // rules/times.ts
checkCode(code: CodeFacts, order: { subtotalFils: number; used: number; usedByCustomer: number; isAssigned: boolean; now: Date }): Failure | null   // rules/codes.ts
nextStatus(status: OrderStatus): OrderStatus | null                                     // rules/status.ts
effectsOf(order: OrderFacts, to: OrderStatus): StatusEffects                             // rules/status.ts

// services/ : change things
quoteCart(db, lines: CartLine[], ctx: { isPickup: boolean; code?: string; customerId?: string; phone?: string; email?: string; now: Date }): Promise<Quote>
placeOrder(db, input: PlaceOrderInput, ctx: { customerId?: string; now: Date }): Promise<Result<{ orderId: string; number: number; token: string; isOld: boolean }>>
changeStatus(db, input: { orderId: string; expected: OrderStatus; to: OrderStatus; by: Actor; when?: When; note?: string; locale?: Locale; now: Date }): Promise<Result<{ told: ('CODE_LIMIT' | 'SLOT_FULL')[]; message: ForCustomer | null }>>   // message: what the customer hears of it
cancelByCustomer(db, token: string, now: Date): Promise<Result<{ orderId: string; wasPlaced: boolean }>>   // wasPlaced: false for one that was never paid, nobody has heard of it
editDetails(db, input: { orderId: string; updatedAt: Date; to: Address | { branchId: string }; contact: Contact; when?: When; by: Actor; now: Date }): Promise<Result<{ timeChanged: boolean }>>
expireUnpaidOrders(db, now: Date, orderId?: string): Promise<void>                      // all that are over, or only this one
closePayments(db, orderId: string, now: Date): Promise<'CLOSED' | 'PAID'>               // before an unpaid order is let go, see 11
changeOrder(db, token: string, now: Date): Promise<'FREE' | 'ORDERED'>                  // "Change order": FREE = go on in the checkout, ORDERED = show the order
startPayment(db, token: string, now: Date): Promise<Result<{ redirectUrl: string }>>    // after the commit, and again for "Finish paying". NOT_FOUND: no order waits for a payment here, show the order page
recordPayment(db, input: { provider: string; ref: string; amountFils: number; result: 'PAID' | 'FAILED'; now: Date }): Promise<{ orderId: string; outcome: 'DONE' | 'KNOWN' | 'REFUND_NEEDED' } | null>   // null: nobody knows this payment
switchToCash(db, token: string, now: Date): Promise<Result<{ orderId: string }>>       // NOT_FOUND as above, also when it was paid in this moment
adjustStock(db, input: { key: string; rows: { id: string; seen: number; wanted: number }[] }, now: Date): Promise<Result<{ id: string; stock: number; sold: number }[]>>
saveItem(db, input: ItemInput, now: Date): Promise<Result<{ id: string; stock: number; sold: number }>>
savePhoto(db, file: Buffer): Promise<Result<PhotoRow>>
takeOne(db, key: string, max: number, seconds: number, now: Date): Promise<boolean>     // services/limits.ts
```

```ts
type Text = { en: string; ar: string };
type ItemNote = { code: 'SOLD_OUT' | 'NEW' | 'MOST_ORDERED' } | { code: 'LEFT'; count: number };   // BR-19
type Actor = { type: 'TEAM'; userId: string } | { type: 'CUSTOMER' } | { type: 'SYSTEM' };
type When = { day: string; windowId: string };                             // what the browser sends. day as 2026-12-28, Dubai
type CartLine = {
  id: string;                                                              // random, made by the browser. /shop/x?line=<id> edits this line
  productId: string; quantity: number; inscription?: string;
  extras: { extraId: string; text?: string }[];
  seenFils?: number;                                                       // price of one box with extras as this browser saw it last. Only to say "it was 165"
};
type PricingInput = {
  lines: { quantity: number; unitFils: number }[]; // one box with its extras
  code?: { type: 'PERCENT' | 'FIXED'; value: number; maxDiscountFils: number | null };
  deliveryFeeFils: number; freeDeliveryFromItems: number; vatRateBps: number;   // fee 0 for a pickup, vatRateBps 0 without a tax number
};
type Totals = { itemCount: number; subtotalFils: number; discountFils: number; deliveryFeeFils: number; totalFils: number; vatFils: number; itemsUntilFree: number };
type QuoteLine = CartLine & {
  slug: string; name: Text; photo: PhotoInfo | null; ground: Ground;
  extraNames: { extraId: string; name: Text; priceFils: number }[];
  unitFils: number; lineFils: number; left: number;                        // unitFils: price plus extras. left: what is there for this line, see 7.2, at most 50
};
type Problem = { lineId: string } & (
  | { code: 'OUT_OF_STOCK'; left: number }                                 // these two block the order
  | { code: 'NOT_AVAILABLE'; extraId?: string }
  | { code: 'PRICE_CHANGED'; wasFils: number; nowFils: number });          // this one only informs
type Quote = Totals & {
  lines: QuoteLine[]; problems: Problem[]; code: { code: string; failure?: Failure } | null; paused: boolean;
  allergens: Allergen[];                                                   // of everything in it, each once
  vatRateBps: number;                                                      // the order keeps it
  feeIfDeliveredFils: number;                                              // what a delivery of this cart costs, also while pickup is chosen
};
type TimesInput = {
  windows: { id: string; startMinute: number; endMinute: number; maxOrders: number | null }[];
  closedDays: string[]; hoursAhead: number;                                // 24: nothing begins earlier than that after ordering
  booked: Record<string, number>;                                          // key: `${day} ${windowId}`
  now: Date;
};
type Times = {
  days: { day: string; closed: boolean; windows: { id: string; from: Date; until: Date; reason?: 'FULL' | 'TOO_SOON' }[] }[]; // 31 days, begins with today
  first: (When & { from: Date; until: Date }) | null;                      // the earliest possible time: on the item page, and preselected in the checkout
};
type Address = { emirate: Emirate; area: string; line: string; note?: string };
type Contact = { name: string; email: string; phone: string; recipient?: { name: string; phone: string } };
type PlaceOrderInput = {
  key: string; lines: CartLine[]; code?: string; totalSeenFils: number; when: When;
  timeSeen: { from: Date; until: Date };                                   // the owner may move a time while the checkout is open
  to: Address | { branchId: string };                                      // delivered there, or picked up at this branch
  contact: Contact; payment: 'CASH' | 'CARD'; locale: 'en' | 'ar';
};
type OrderFacts = { status: OrderStatus; paymentMethod: PaymentMethod; paymentStatus: PaymentStatus; isTimeOver: boolean };
type StatusEffects = { stock: 'GIVE_BACK' | 'TAKE' | null; payment: 'PAID' | 'UNPAID' | null; becomesCash: boolean; needsNewTime: boolean };
type PhotoRow = ProductImage;                                              // the row as Prisma returns it. In services/photos.ts, ItemInput in services/items.ts, all others in lib/types.ts
type Translator = ReturnType<typeof createTranslator<Messages>>;           // of next-intl, works in pages and emails. Without <Messages> any key would compile
```

---

## 6. Data model

The full schema is [prisma/schema.prisma](../prisma/schema.prisma): 21 tables, five of them belong to Better Auth. The migrations were applied to an empty database (**checked**). They hold a few statements that Prisma cannot express; they are listed at the top of the schema.

```mermaid
erDiagram
  User ||--o| Customer : "signs in as"
  Customer ||--o{ Order : places
  Customer ||--o{ CustomerCode : holds
  DiscountCode ||--o{ CustomerCode : "assigned to"
  DiscountCode ||--o{ Order : "used in"
  Product ||--o{ ProductImage : shows
  Order ||--|{ OrderItem : contains
  OrderItem ||--o{ OrderItemExtra : with
  Extra ||--o{ OrderItemExtra : "chosen as"
  Order ||--o{ OrderEvent : logs
  Order ||--o{ Payment : "paid by"
  TimeWindow ||--o{ Order : "booked for"
  Branch ||--o{ Order : "picked up at"
```

| Decision | Reason |
|---|---|
| **Guests live in `Customer`, not in `User`** | Better Auth refuses a Google sign-in when a `User` with that email exists but was never verified (**checked** in the 1.7.32 source). A guest stored as a `User` could never sign in with Google later. `Customer.userId` stays empty until the first sign-in, then their old orders appear by themselves |
| **`User` means a login**, `Customer` means a buyer | Staff are users without being customers |
| **Price and stock sit on `Product`** | Every item is one box of 15 pieces (`BR-30`). The 15 stands once, in `lib/limits.ts` |
| **No categories, no extras per item, no address table** | Six items. Extras are offered with every item, the address of a returning customer is taken from the last delivery, name and mobile from the `Customer` |
| **Orders copy names, prices, address and photo key** | Editing or removing an item never changes a past order |
| **Items are archived, not deleted.** Extras are switched off | Old orders and reports keep working |
| **`stagePosition` is unique, 1 to 4** | Two items can never share a place on the landing page. Swapping: empty both, then set both, in one transaction |
| **Statuses, emirates and allergens are database enums** | A typing mistake cannot reach the data |
| **An order holds its stock exactly as long as it is not `CANCELLED`** | No second mark that could contradict the status. Changing the status is one `UPDATE` with the old status as a condition, so stock is given back once, never twice |
| **Uses of a code are counted from the orders** that carry it and are not cancelled | No counter to keep in step. Cancelling frees the use by itself, bringing back takes it again |
| **`by` and `failed` on `OrderEvent`** | The history says who did something. Failed messages are found with one query |
| **`extraId` on `OrderItemExtra`** | "Order it again" has to know which extra it was |
| **`timeChangedAt` on `Order`** | The order page can say openly that the time has moved |
| **One device, several orders**: `(endpoint, orderId)` is unique in `PushSubscription` | Whoever has two orders gets news about both. Customers' devices always belong to an order, team devices to a person. PostgreSQL treats two empty `orderId` as different, so before saving a team device, delete its row without an order |
| **`dueFrom` and `dueUntil` on `Order`** | The chosen time as two moments, copied, so that changing the times of the day never moves an order. `dueFrom` sorts the kitchen's work, **an order is late from `dueUntil` on**, with one exception ([7.3](#73-times-for-delivery-and-pickup)) |
| **`branchId` on `Order`** | Set: a pickup at this branch. A pickup is an order like any other, without address and fee, not a second kind of order. The address is read from the branch, not copied: who still has to come needs the one that is right today. So a branch is switched off, never deleted. The statuses stay the same; for a pickup `OUT_FOR_DELIVERY` means "ready at the branch" and `DELIVERED` "picked up", and one function chooses the words |
| **`CHECK` on `Order`** | The database itself refuses a delivery without an address and a pickup with a fee |
| **`CHECK` on `Product`: visible only with a price** | Nobody can put a box into the shop for 0 by mistake |
| **`isCutout` on `ProductImage`** | Found out once at upload. Decides whether the photo stands on the moving ground and may be on the landing page |
| **`ProductImage.productId` may be empty** | Photos are uploaded before the item is saved. What is not attached within 24 hours is removed |
| **`CHECK (stock >= 0)`** | The database itself refuses to oversell, even if code is wrong |
| **`StoreSettings` has exactly one row** | Everything the owner can change about the shop. `emirates` and `closedDays` are lists in that row, no tables. |
| **`Branch` is a table of its own**, without a switch for pickup as a whole | The owner adds and closes branches. Pickup is offered as long as one is active, so nothing can contradict that. Stock and times are the same for all of them (`BR-31`) |

---

## 7. Core algorithms

### 7.1 Totals

Pure function, one place, used by the cart, the checkout and the order. Rules `BR-01` to `BR-07`, with worked examples in [REQUIREMENTS 2](REQUIREMENTS.md#2-business-rules).

```
line      = quantity × (price + its extras)
subtotal  = sum of lines
itemCount = sum of quantities                         (a box is one item, extras never count)
discount  = PERCENT: Math.round(subtotal × value ÷ 100 ÷ 25) × 25, at most maxDiscount
            FIXED:   value
            never more than subtotal
delivery  = itemCount >= freeDeliveryFromItems ? 0 : deliveryFee          (a pickup is calculated with a deliveryFee of 0)
total     = subtotal − discount + delivery
vat       = vatRateBps is 0 ? 0 : round(total × rate ÷ (10000 + rate))      (rate 500 = 5%)
itemsUntilFree = delivery is 0 ? 0 : freeDeliveryFromItems − itemCount
```

An empty cart: everything 0, also the delivery.

### 7.2 Quote

The cart in the browser holds only ids, quantities and texts, plus photo and ground of the item added last, so that `/cart` can draw its stage at once. `quoteCart` turns it into names, photos, prices and totals, and reports problems instead of failing. The cart and the checkout show what the quote says and nothing else.

**What can be bought.** One function decides it (`quoteLine` in `services/quote.ts`), and an order is placed for what `quoteCart` says:

- An item: visible, not removed. Otherwise `NOT_AVAILABLE`.
- An extra: `isAvailable`. Otherwise `NOT_AVAILABLE` with its `extraId`. The line then counts without it.
- Stock: enough left. **Two lines can hold the same item** with different names on them, so the stock is handed out in the order of the cart. A line that gets all it wants is fine. The first one that does not is `OUT_OF_STOCK` with what is left **for it**, the next ones with 0. "Only 1 box left. Take 1" then always solves the problem of its line.
- A line that cannot be bought at all (gone, or 0 left) counts 0 in the totals and not as an item. A line with too few left counts with the wanted quantity: the customer has to decide.
- An id nobody knows (tampered with, or from another database) is left out of the answer. The browser removes such lines.
- `PRICE_CHANGED` when `seenFils` is set and differs. The browser then stores the new price as seen, so it is said once.
- A name on an item without a plaque is dropped silently, a longer one is cut by the schema.

- **Pickup:** the fee is 0 (`BR-31`). The checkout says which way was chosen. The cart asks in the same way with what the checkout remembers, otherwise as a delivery.

The settings, the items with their first photo and the extras need four queries, whatever the cart holds. A code needs up to four more.

### 7.3 Times for delivery and pickup

**Nothing begins earlier than 24 hours after ordering** (`BR-11`). Input: the times of the day, closed days, the hours ahead, what is booked already per day and time, `now`. All times in `Asia/Dubai` (UTC+4 all year, no clock changes).

- **The days** begin with today and end 30 days later (`DAYS_AHEAD` in `lib/limits.ts`). A closed day stays in the list, marked as closed.
- **A time** can be chosen unless one of these is true. The first one that fits is the reason:
  1. `TOO_SOON`: it **begins** before `now + hoursAhead`. Exactly 24 hours is enough,
  2. `FULL`: booked deliveries ≥ `maxOrders`, if a limit is set. Cancelled orders and pickups do not count.
- **`first`** is the first time that can be chosen on a day that is not closed, otherwise `null`. The item page writes it as "The earliest is …", the checkout preselects it.
- **The checkout** does not show the days on which every time begins too soon. With 24 hours it therefore starts with tomorrow, late in the evening with the day after.
- **`checkTime`** says whether a chosen time is still possible. The form of the checkout never offers one that is not, it sees `closed` and `reason` in the list. **`placeOrder` asks `checkTime` with the clock of the server**: a form that was open too long, a wrong clock on the phone or an invented request cannot get around the 24 hours. A day or a time that is not in the list, or a closed day: `SLOT_UNAVAILABLE`.
- **Pickup** is the same function with its own hours ahead, without bookings and without limits. `getTimes(now)` in `queries/times.ts` gives both: `{ delivery, pickup }`, `pickup` is `null` when the shop does not offer it.
- **Late** is an order that the team still has to do something about when its time is over (`dueUntil <= now`): new, in preparation or on its way, never one that waits for its payment. **A pickup that is ready waits for its customer**, who is not told that it is late (`rules/news.ts`). For the team it is late when its day is over, because then somebody has forgotten to close it. `isLate` and `whereLate` in `lib/status.ts` say the same for both red marks, "Needs attention" and the filter "Late". Whether a cancelled order that is brought back needs a new time is another question: there only its time counts.
- **The team has more freedom:** it may choose every time whose end is still ahead, up to 30 days. "Full", "Closed" and "Too soon" are only shown to it as a hint.

### 7.4 Placing an order

The most important code in the project. It must be correct when 50 people press the button at the same moment.

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as Action
  participant S as placeOrder
  participant D as Database
  B->>A: lines, details, time, code, payment, total seen, key
  A->>D: validate, then: order with this key?
  D-->>B: yes: the same answer again
  A->>A: limits
  A->>S: call
  S->>D: quote again from the database
  S-->>B: PRICE_CHANGED if the total differs from the one seen
  S->>D: BEGIN
  S->>D: lock the time, count booked deliveries
  S->>D: take stock, item by item
  S->>D: create or find the customer
  S->>D: lock the discount code, count its uses
  S->>D: create the order
  S->>D: COMMIT
  S-->>A: number and token
  A->>A: card: open a payment
  A-->>B: token, and where to go next
  A-)B: email and push, after the response
```

1. **Same key, same answer.** If an order with this `idempotencyKey` exists, that is the answer (`findByKey`). The action asks this directly after validating, **before the limits**, so that a retry is never refused as "too many". A double click, a retry or a lost connection can never create two orders. If two requests race, the unique index stops the second (Prisma error `P2002`); catch that error outside the transaction and return the first order. No order with this key, then the number that was drawn belongs to another one (`BR-23`): nothing of that try is left, and it begins again, five times at most.
   - **The browser** makes the key at the first press and keeps it as `order key`, together with what was sent ([section 15](#15-security)). **It keeps the key** after `UNKNOWN` and `RATE_LIMITED`: the order may exist. `UNKNOWN` is also what `answerOf` in `lib/result.ts` says when the connection is lost or silent for 15 seconds. Every page speaks at that moment, so no message about it stands in a transition: React would hold it back until the browser gives up the request. **Next.js sends one action after the other, and a refresh waits in the same row.** While one hangs, everything after it waits too, only going to a page does not: "Discard" in the admin goes to its own page once more (`use-ending.ts`). It sends the same key again, also after a reload. **It throws the key away** after success and after every other refusal. `crypto.randomUUID` is missing on plain `http` addresses other than localhost: use `crypto.getRandomValues`.
   - **Something else goes with the same key**, because the customer has changed it after a lost answer: the first order may be there or not, and nobody but the shop knows. So the key stays the same, which makes one order at most, and the answer says `isOld` when the order was there before. Then the browser does not follow it: it says that an earlier order has arrived, with a link, drops the key, and leaves the cart alone. Ordering this one too is the next press, and their decision.
   - **Before `placeOrder` returns any refusal, it looks for the key.** The first of two equal requests may have taken the last box, and the second must not tell the same person that it is sold out. The checkout keeps to it as well: after a reload without an answer their own box may look sold out, so a blocked line does not stop the press, and the shop says what is there.
2. **Check what can be checked without locking:** the shop accepts orders (`ORDERS_PAUSED`), the emirate is active (`AREA_CLOSED`) or the chosen branch is (`PICKUP_CLOSED`), the time can be chosen (`checkTime`) and still has the hours that the customer has read (`timeSeen`, otherwise `SLOT_UNAVAILABLE`), for a delivery the buyer or the recipient has a UAE mobile, the phone and the email have fewer than 3 open cash orders (`BR-25`, only for cash with something to collect). The three open cash orders are counted without a lock too: several that are sent in the very same moment can get past it, up to the limit of requests (15). That happens only on purpose, and the team sees them.
3. **Quote again** from the database. A problem that blocks, more than 50 boxes together (`TOO_MANY_BOXES`), or an error of the code is returned, in this order. If the total differs from the one the customer saw, return `PRICE_CHANGED` with the new total.
4. **Transaction**, default isolation, locks always taken in this order, everywhere, to avoid deadlocks: **order, time, items by id, customer, code.** Saving the settings takes the row of the settings before all of them, then branches and extras, in a way that lets orders pointing to them through.
   1. A delivery: `SELECT ... FROM "TimeWindow" WHERE id = $1 FOR NO KEY UPDATE`, count the deliveries for that day and time that are not cancelled, stop with `SLOT_FULL` if none is left.
   2. The items, lines with the same item added up first: `SELECT id, stock ... WHERE id = ANY($ids) ORDER BY id FOR NO KEY UPDATE`, then one `UPDATE` for each. `takeStock` looks at all of them first and takes all or nothing. It answers what is missing, `OUT_OF_STOCK` or, if it was removed, `NOT_AVAILABLE`, and whoever calls it throws, so that everything is undone. Only a payment that arrives late does not throw, see 7.8. **The database sorts, here and on the stock page and in the editor:** it may sort ids in another way than JavaScript.
   3. The `Customer`. Signed in, it is `ctx.customerId`: fill in the mobile if it is still empty. As a guest, by lower-case email, in three statements that also work when two first orders arrive at once: `createMany({ data: [guest], skipDuplicates: true })`, then `updateMany({ where: { email, userId: null }, data: { name, phone } })`, then read it. Name and phone follow the newest order, but **a customer who has a login is left exactly as they are**, because anybody can type any email.
   4. If there is a code: lock its row (`SELECT id FROM "DiscountCode" WHERE code = $1 FOR NO KEY UPDATE`), then read it and its uses again and ask `checkCode`. Uses = orders with this `discountCodeId` that are not cancelled; uses of this person = those of them with the same customer, the same phone or the same email. The row is locked by now, so two people cannot both take the last use.
   5. Insert the order with `dueFrom`, `dueUntil`, `discountCodeId`, items, extras and the first `OrderEvent`.
5. **Cash:** status `NEW`. **Card:** status `AWAITING_PAYMENT`, `paymentExpiresAt = now + 30 minutes`. Stock is already taken.
6. **After the commit**, in the action: a card order gets its payment page through `startPayment`. If the gateway does not answer, the order still exists, and the customer lands on the order page with "Finish paying". Then the messages, with `after()`. The service does neither, so tests can call it without Next.js. A failed email never fails an order.
7. **The answer is `{ token, next, isOld }`, not a redirect:** the browser has to remember which order belongs to its cart. It writes `ordered: token` and `taken`, the lines that were sent, into the cart, drops the key and goes to `next`, the order page or the payment page.
8. **The cart is emptied by the order page**, once it shows **the order whose token stands in the cart as `ordered`** and that order no longer waits for payment. It takes out what that order has `taken`: a box that was added since stays, because the page may be opened much later (the tab was closed after paying). An older order opened from an email leaves the cart alone. Until then "Change order" finds everything as it was.
9. **The checkout opens and `ordered` is set** (the customer pressed Back on the payment page, or came back later; also on `pageshow` from the browser's memory): it calls `changeOrder(token)`. `FREE`: the unpaid order is cancelled or was over anyway, forget `ordered` and go on. `ORDERED`: it is paid or accepted, go to the order page.

The locked `SELECT` is what makes this safe: PostgreSQL makes the second buyer wait, and then gives them the number that the first one has left. `stock >= 0` stands in the table as well, should anybody ever forget the lock. Proof with 50 buyers: `tests/integration/many.test.ts`.

Use Prisma's `$transaction(async (tx) => ...)` (`maxWait` and `timeout` stand in `server/db.ts`, for all of them), and `tx.$queryRaw` and `tx.$executeRaw` for the statements above. **Never call the network inside the transaction.**

**Every lock is written `FOR NO KEY UPDATE`, never `FOR UPDATE`.** Both make two writers wait for each other. But a new order also puts a light lock (`FOR KEY SHARE`) on every row it points to, its time and its items, and `FOR UPDATE` would block that one as well: a pickup that has taken its box waits for the time, a delivery that holds the time waits for the box, and the database has to end one of them.

### 7.5 Changing a status

```mermaid
stateDiagram-v2
  [*] --> NEW: cash order
  [*] --> AWAITING_PAYMENT: card order
  AWAITING_PAYMENT --> NEW: paid
  AWAITING_PAYMENT --> CANCELLED: 30 minutes passed
  NEW --> PREPARING
  PREPARING --> OUT_FOR_DELIVERY
  OUT_FOR_DELIVERY --> DELIVERED
  NEW --> CANCELLED: customer or team
  DELIVERED --> PREPARING: correction by the team
```

The diagram shows the normal path. **The team may move an order to any status, forwards or backwards** (`BR-15`). `effectsOf` in `rules/status.ts` says what a change does, `changeStatus` does it in one transaction:

1. Lock the order, then compare its status with `expected`. Another one means that somebody was faster: `STATUS_CHANGED` with `by`, `name` and `time` of the event that led to it. `name` is empty when it was the timer or a payment. Because of the lock two people who cancel at the same time give the stock back once.
2. **To `CANCELLED`:** set `cancelledAt`, give the stock back, items by id. The use of a code and the place in the time are free again by themselves, because both are counted from orders that are not cancelled.
3. **From `CANCELLED` to anything else:** take the stock again with the statement from 7.4. Not enough means the change is refused, and the message names the item. Clear `cancelledAt`. A code or a time that is full by now does not stop the team: lock both rows, count, go through, and let `told` say so.
4. **To `DELIVERED`:** set `deliveredAt`; a cash order becomes `PAID`. **Away from `DELIVERED`:** clear `deliveredAt`; a cash order goes back to `UNPAID`.
5. **Never to `AWAITING_PAYMENT`:** only placing a card order leads there. **Never from `DELIVERED` to `CANCELLED`:** what was delivered goes back a step first (`FR-AOR-12`). `mayGo` in `rules/status.ts` knows both.
6. **A card order that is not `PAID` and goes to anything but `CANCELLED` becomes a cash order**, `UNPAID` (`BR-29`): one that waits for payment and is taken on by the team, one that was cancelled because nobody paid within 30 minutes, and a cancelled one whose money was given back. The page says so before.
7. **A new time is needed** (`when` is required, otherwise `VALIDATION`) when the order goes back from `OUT_FOR_DELIVERY` or `DELIVERED`, and when it comes from `CANCELLED` or `AWAITING_PAYMENT` and its time is over by now. Never when it goes to `DELIVERED`. `when` sets `dueFrom`, `dueUntil` and `windowId`, and `timeChangedAt` if it is another time than before. The same happens when the team edits the time.
8. Write an `OrderEvent` with who, from, to and the note.
9. After the commit, the action notifies the customer if the box is ticked. **The box is only there for changes that have a message** ([12](#12-notifications)): on the way or ready, delivered or picked up, cancelled, a new time. It is always ticked at first: whoever corrects a slip takes the tick away.

The team takes on or cancels an order that waits for payment: the action calls `closePayments` first, see [11](#11-payments).

A customer cancels through `cancelByCustomer`: only from `NEW` or `AWAITING_PAYMENT`, otherwise `TOO_LATE`. One that is cancelled already is `NOT_FOUND`: the page is shown again and says so. It is the same `changeStatus` with `by: CUSTOMER`. Did a colleague change the status in between, it reads the order again: still possible, once more; otherwise `TOO_LATE`. **It never passes on `STATUS_CHANGED`,** which carries the name of a team member.

### 7.6 Editing stock and items

**Stock.** An order may arrive while someone is typing. The page sends, for each changed row, the number it showed (`seen`) and the number typed (`wanted`), and the server applies the difference, in one transaction: lock the rows (`SELECT id, stock FROM "Product" WHERE id IN (...) ORDER BY id FOR NO KEY UPDATE`), calculate `max(0, stock + wanted - seen)`, never above 9,999, write. If 10 was shown, 30 was typed and 2 were sold meanwhile, the result is 28, not 30. The answer carries the new number and `sold = max(0, seen - stock before)`, and the row says what happened.

- **No answer came:** nobody knows whether it was saved. What was typed stays, and the next try carries the same key as the first. The key is written in the same transaction as the numbers (a row of `RateLimitBucket`, `stock <key>` or `item <key>`, kept for 30 days, `services/once.ts`). If it is there already, nothing changes and the answer has the current numbers. So no difference counts twice and none is lost, whatever was sold in between. What was sent stays in `sessionStorage` from pressing "Save" until its answer, so a reload and "Back" cannot forget it either: the page then opens with it, fixed, under its old key. After a day it is dropped, the key lives longer. After "Discard" and "Back" the page reads the numbers again, because the browser would show the old ones from memory. Nothing is repeated by itself.
- **The answer comes after "Back":** one is on the next page already, and nobody reads the bar any more. "Saved" is said there, everything else as `admin.save.open`. The page itself treats it as an answer that was lost. After "Forward" the page is a new one that never heard the answer: so "Saved" is also sent as an event, and whichever form is on the screen empties itself (`use-ending.ts`, the same for all forms).
- **The answer comes before the page.** Next.js hands over the answer of a save while the page with the new numbers is still on its way, with a weak signal a quarter of a second or more. The form stays locked with what was sent until that page is there: unlocked with the old number, the next one typed would be counted from it. `useEnding` compares what the server has given the page (`shown`) with what stood there when the answer came. So **every save that succeeds calls `refresh()`**, otherwise its form stays locked. If the page stays away too, "Save" and "Discard" work again after 15 seconds, as without an answer.
- **"Discard" while the save still hangs** does not wait for it, but asks the shop first. A save that arrived only after that, with the same number typed once more in between, would count twice. A transaction ends after 15 seconds at most, so somebody would have to do all of that within these seconds. Left as it is.

**The item editor** saves the stock the same way, and when no answer came it does the same: the same key and the same version, and nothing can be changed until the answer is there. The version matters: if a colleague saves in between, the second try must be refused like the first, although the page knows the newer version by now. A new item keeps the key as its id, so that the second try can open it. For everything else it sends the `updatedAt` of the item it opened. If the item was saved since then, nothing is written and the answer is `CHANGED_MEANWHILE` with the time; the page then holds the newer version below what was typed, and "Save anyway" sends its time. So only the fields one has touched replace what the other person saved. Every save sets `updatedAt`, also when only a photo changed. **Orders and the stock page leave `updatedAt` alone:** they change the stock with raw SQL. Otherwise every sale would stop the owner from saving.

**Locks in the item editor:** one save after the other (`pg_advisory_xact_lock`), so that two new items never take the same address or place. Then the item and the one whose place it takes, both in one statement and sorted by id, before anything else is read. An order takes its items in the same order, so one waits for the other and never both.

**A place on the landing page that is taken:** the item that had it gets the old place of this one, or none. Because the column is unique, both are emptied first.

**Photos** belong to the item only after Save: the form sends the ids in their order, the server attaches these, detaches the others (`productId = null`) and sets `position`. It never touches the files.

### 7.7 What stands where on the home page

One query (`queries/shop.ts`, `getShop`) loads all visible items, each with its cover, in the order of `BR-18`. The rest is worked out in memory:

1. **The boxes:** items with a place whose cover is a cut-out, by place, without sold-out ones. None left: all of them, with "Sold out". No item has a place: the first two items with a cut-out cover.
2. **More chocolates:** those that are not among the boxes, two at most, first those that can be bought (`pickMore`). The Shop page shows all of them in the order of the query: items with a place first, then the others, oldest first.
3. **One note** per item (`BR-19`): `SOLD_OUT`, `LEFT` with the number, `NEW`, `MOST_ORDERED`.
4. **Most ordered** is one small sum over the last 30 days. It is remembered for 10 minutes in a variable of the module. A second copy of the app may be a few minutes apart, which harms nobody.

### 7.8 A payment arrives

A gateway may report a payment twice, late, or after the customer has changed their mind. `recordPayment` is the only place that marks an order as paid. In one transaction, order first and payment second, like everywhere:

1. Find the payment by `provider` and `ref`, lock its order. Nobody knows this payment: log it, answer `null`.
2. `FAILED`: `UPDATE "Payment" SET status = 'FAILED' WHERE ... AND status = 'UNPAID'`, note it in the history. The order keeps waiting, the customer can try another card.
3. `PAID`: `UPDATE "Payment" SET status = 'PAID', "amountFils" = $received WHERE ... AND status IN ('UNPAID', 'FAILED')`. Zero rows means it was known already: stop, answer the gateway with 200.
4. The amount is not the total of the order: stop here, log it. The order stays as it is, `REFUND_NEEDED`.
5. Otherwise it depends on the order:

| The order | What happens |
|---|---|
| waits for payment | `NEW`, paid, messages go out |
| is running and unpaid (the customer had switched to cash, or the team took it on) | Payment method `CARD`, paid. Nothing to collect at the door |
| was cancelled because the 30 minutes were over: its last event of the type `STATUS` is by `SYSTEM` | **First look, then act:** lock its items by id and compare. Enough for all of them: take the stock, `NEW` and paid. Not enough: it stays cancelled, `REFUND_NEEDED`. **Do not throw here:** that would also undo step 3, and nobody would ever know about the money |
| was cancelled by a person (also by "Change order"), or is paid already | It stays as it is, `REFUND_NEEDED` |

An order that comes back this way may be late by now. The team sees that at the top of its list and calls.

**Payments to give back** are found by a query, not by a mark. One payment pays an order: the oldest `PAID` one whose amount is the total, if the order has the method `CARD` and is not cancelled. **Every other `PAID` payment is money to give back.** They stand under "Needs attention" and on the order until the owner marks them, **each payment on its own**: the payment becomes `REFUNDED`, and the order too, but only if it is cancelled. An order that was paid twice stays paid, so nobody collects again at the door.

`switchToCash`: only while the order waits for payment and before `paymentExpiresAt`, and only with fewer than 3 open cash orders (`BR-25`). It becomes `NEW` with payment method `CASH`. If the card payment arrives after all, the table above takes care of it.

---

## 8. Sign-in and roles

| Who | How they sign in | Role |
|---|---|---|
| Guest | No sign-in. Email and phone at checkout | none |
| Customer | Google or Apple | `customer` |
| Staff | Email and password at `/admin/login`, invited by the owner | `staff` |
| Owner | Email and password. The first owner is created by a script | `owner` |

The settings below are in [auth.ts](../src/server/auth.ts) and are proved by `tests/integration/sign-in.test.ts` (**checked**), those for Google, Apple and the sample customer by `customers-sign-in.test.ts`.

- Plugins: `admin` (roles, switching accounts off). **Not `nextCookies`,** although the library advises it for Next.js: when a sign-in has ended meanwhile, it deletes the cookie in the middle of a "Save", Next.js then draws the page anew, and what was typed is gone. Nothing here signs in through an action, the browser client does (**checked**).
- `admin({ defaultRole: 'customer', roles })`, and **no role gets any right, the owner neither**. The plugin brings addresses that manage people (`/admin/set-role`, `/admin/ban-user` and others). They know nothing of the last owner, so they answer everybody with 403 (**checked**). `services/team.ts` manages people instead, and what it asks the library for on the server needs no right.
- `role`, `banned` and related fields are declared `input: false` by the plugin, so nobody can send `role: "owner"` to `/update-user`. Signing up with a password is switched off completely.
- `emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: 12, revokeSessionsOnPasswordReset: true, resetPasswordTokenExpiresIn: 86400 }`.
- `rateLimit: { enabled: true, storage: 'database' }`. The default keeps counts in memory, which does not work with two app copies. Built in: more than 3 sign-in tries within 10 seconds from one address are refused.
- **Google and Apple need more room than that.** Phones in one mobile network often share one address, so the fourth customer within 10 seconds would be refused (**checked**: exactly that happened with the default). `customRules: { '/sign-in/social': { window: 10, max: 100 } }` is in the starter, with a test.
- **Changing plugins changes tables.** Run `npx auth@1.7.32 generate --config src/server/auth.ts --output prisma/schema.prisma --yes`, then `npm run db:migrate`.
- `accountLinking: { enabled: true }` **without** `trustedProviders`: Google and Apple open the same account only when they say that the email is verified (**checked**).
- `encryptOAuthTokens: true`: the access and refresh tokens are not readable in the database. The identity token is, it says what the row of the user says anyway.
- **An email that is not verified gets no account** (`databaseHooks.user.create.before`). Otherwise it would occupy the address, and its owner could never sign in (**checked**). So whoever creates a user sends `emailVerified: true`.
- Somebody of the team who comes with Google and their verified email enters with the role of the team. That is as strong as the link for the password, which goes to the same mailbox.

**At every sign-in** (`databaseHooks.session.create.after`, `linkCustomer`): only for the role `customer` with a verified email that has no `Customer` yet: the one with the same email gets its `userId`, and if there is none it is created. A failure never stops the sign-in, the next one tries again. Past guest orders are then already on the account. There is no saved address: the checkout is filled in from the last delivery.

**Inviting staff:** the owner enters name, email and role. The server creates the user without a password and with `emailVerified: true`, then calls `requestPasswordReset`. The email is the invitation (`email.invite`) as long as the person has no `Account` row with `providerId = 'credential'`, afterwards the ordinary password email (`email.password`). The link leads over an address of the library, `/api/auth/reset-password/<token>`: it looks whether the link still works and only then opens our page, so nobody types a password for one that is over. The person sets a password there; Better Auth creates the password record if there is none (**checked**). The invitation also says where to sign in later, because its link works only once. If the email already belongs to a customer or to somebody who was switched off, the role changes and the link is sent all the same: without a password a customer could not enter the admin. A customer keeps their own name, somebody who was switched off gets the one that was typed. Whoever is in the team already gets one more link and stays what they are, oneself too, and the page says so. **An invitation that nobody has answered can be taken back** (`takeBack`), with a slip in its address perhaps: its link leads nowhere any more, the person is deleted, and somebody who was a customer before is one again. `sendResetPassword` must do nothing for users with the role `customer`, so the password route stays closed to them, nor for whoever is switched off, and it must not wait for the mail server: Better Auth waits for it before it answers, and the delay would tell who is in the team (**checked**). The `user` it receives has no `role` in its type: read the role from the database.

**Access checks.** A cookie check in `proxy.ts` would not be secure, so there is none. Every admin page and every action calls `requireRole('staff')` or `requireRole('owner')` from `server/session.ts` itself. There must always be an owner **who can sign in**: `services/team.ts` counts the others who are switched on and have a password, then changes one. Whoever was only invited does not count, that email may never arrive. One change comes after the other (the lock on `StoreSettings`, as in `services/settings.ts`), so two owners who remove each other at the same moment cannot both succeed. Whoever gets another role or is switched off is signed out everywhere. Their devices stay registered: `tellTeam` asks each time who belongs to the team, and a device that was removed would leave a switch in that browser that says "on" while nothing comes.

**Inside Instagram, TikTok and Facebook** Google refuses to sign in ([its rule](https://developers.googleblog.com/en/upcoming-security-changes-to-googles-oauth-20-authorization-endpoint-in-embedded-webviews/), error `disallowed_useragent`), and a page cannot force the phone to open Safari or Chrome. `lib/in-app-browser.ts` recognises these apps by the user agent (`Instagram`, `FBAN`, `FBAV`, `TikTok`, `musical_ly`, `BytedanceWebview`, and `; wv)` on Android), and the slab shows the guest first and "Copy link" (`FR-ENT-08`). The list is from memory and must be tried on real phones (P6-05, nobody has done it yet). If it guesses wrong, nothing is lost: guests can do everything. The cart lies in that app's own storage and does not move to Safari.

**Whoever does not come back signed in** lands on `/sign-in` with "error" in its address: after "Cancel" at Google because `errorCallbackURL` says so, after more than ten minutes or a second time because `onAPIError.errorURL` says so. Without the second one the library shows a page of its own.

**Google:** needs no HTTPS on this PC, the redirect address is `http://localhost:3000/api/auth/callback/google`. Never tried against Google itself, the keys are missing.
**Apple:** does not work on localhost and needs HTTPS, a paid Apple Developer membership, a Service ID, Team ID, Key ID and a `.p8` key. The client secret is a token that lasts at most 6 months, so `server/apple-secret.ts` signs a new one for 180 days at every start. **The app has to be started again at least every 180 days.** `https://appleid.apple.com` is in `trustedOrigins`. Apple sends the name and email only the first time.
**A provider without credentials:** the button is hidden. With `DEMO_SIGN_IN=true`, which is refused in production, a sample customer can sign in. Its button gives way to the one of Google, its address stays as long as the switch is on. It never signs in somebody of the team. The app refuses to start with `DEMO_SIGN_IN` in production.

---

## 9. Languages, numbers, dates

- Addresses always carry the language: `/en/...` and `/ar/...`. The first visit follows the browser, otherwise English. The choice is remembered.
- **The language switch is a plain `<a href="/ar/..." hreflang="ar">`**, not our `Link`. The whole document changes (language, direction, fonts), so the page loads anew. A switch without reload causes errors from the theme script (**checked**). next-intl stores the choice in its cookie by itself. Keep the query string in the address. Cart and checkout texts survive because they live in browser storage; pages with unsaved admin changes ask first.
- **Only the needed texts go to the browser.** By default next-intl sends every text to every visitor, the admin's included (**checked**). Layouts pass `clientTexts('common', 'errors', 'cart')` to `NextIntlClientProvider`. A nested provider replaces the outer one, so repeat `common` and `errors`.
- **Arabic letters need `adjustFontFallback: false`** on the Latin fonts. Otherwise Next.js inserts a system font that catches Arabic letters before Amiri and Plex get their turn (**checked**).
- `<html lang dir>` comes from the language. Layout uses logical CSS only (`margin-inline-start`, Tailwind `ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`).
- **Trap:** a logical margin follows the element's *own* direction. The `Price` component is always left-to-right, so `ms-auto` on it pushes the wrong way in Arabic. Push with a flexible label next to it instead. This happened in the design preview.
- Names and descriptions have an English and an Arabic column. Both are required in the admin.
- **Numbers use Latin digits in both languages** (`ar-AE-u-nu-latn`). `lib/digits.ts` converts Arabic digits (٠١٢٣) typed into phone, code and quantity fields.
- Dates are stored in UTC and shown in `Asia/Dubai`. Delivery days are plain dates. Helpers are in `lib/dates.ts`; no date library is needed because the UAE has no clock changes.
- **Phones** are stored as `+9715XXXXXXXX`. Accept `05…`, `5…`, `971…`, `00971…` and `+971…`.
- **Search exists only in the admin** (orders and clients): number, name, phone, email, for orders also who receives it, area and address. **One column has all of it in one spelling:** `search` in `Order` and `Customer`, which the database fills in by itself with its function `fold`: small letters without their marks (أ is ا, é is e), Latin digits, and ا for ٱ, ه for ة, ي for ى, because people type them for one another. `fold` in `server/rules/search.ts` makes the same out of what somebody looks for, and a test compares the two for every letter there is. Every word has to be somewhere, in any order. A phone is looked for in its stored form, and everything without invisible direction marks. **Nobody can write the column:** whoever copies a whole row leaves it out, otherwise the database refuses. The shop has six items and no search.
- Arabic plurals have six forms. Always use ICU plurals, never build a sentence from pieces.
- **Phone numbers, emails and codes inside an Arabic sentence** need `<bdi dir="ltr">`, otherwise the plus sign and the groups of digits change places.

---

## 10. Photos

### 10.1 Upload and serving

1. The admin sends one file per request to `POST /api/uploads` (a Route Handler, because Server Actions accept only 1 MB by default).
2. The server checks where the request comes from, the role, the size (12 MB at most, it stops reading there) and the real type by decoding it with sharp. JPEG, PNG and WebP only. iPhones convert HEIC to JPEG by themselves when the input lists these types.
3. sharp rotates by EXIF and removes all metadata. Then the two kinds of photo take different ways:

| | Cut-out (transparent background) | Photo with its own background |
|---|---|---|
| Recognised by | `(await sharp(file).stats()).isOpaque === false` (**checked**: a PNG with an alpha channel that is fully opaque counts as a normal photo) | everything else |
| Prepared | Framed into a square, see 10.2 | Unchanged |
| Written as AVIF | 480, 960, 1600 px, transparency kept | 480, 960, 1600, 2400 px, never wider than the original |
| Shown | Stands on the moving ground, on tile colour in the grid | Fills the space, cropped from the middle |

4. A tiny blurred preview goes into the database. Files go to `products/<image id>/<width>.avif` through the storage interface.
5. `GET /media/...` serves them with `Cache-Control: public, max-age=31536000, immutable`. A replaced photo gets a new id, so nobody sees an old copy.
6. **Removing a photo only clears its `productId`.** The clean-up of [section 14](#14-background-work) deletes the files later, but never those an old order (`OrderItem.imageKey`) still shows. An editor that was open for longer than a day may still send such a photo: `saveItem` answers `PHOTOS_GONE` with their ids in `field` and saves nothing, the page takes them out and keeps everything else.

```ts
interface Storage { put(key: string, data: Buffer): Promise<void>; get(key: string): Promise<ReadableStream | null>; remove(prefix: string): Promise<void> }
```

It writes to the folder `UPLOADS_DIR`. An S3 version is one more file and one setting when needed.

**`get` opens the file with the first read and closes it when the reader stops.** When a visitor is gone before the answer begins, Next.js never touches the body: a plain file stream stays open for ever (3,000 such requests left about 1,270 files open, **measured**). A `Blob` solves that but keeps files open for a while when somebody leaves in the middle of a photo, which is everyday on a phone. The small generator in `storage.ts` does both right.

**Each photo is its own record.** Replace, remove, reorder and "Make it the cover" act on one photo and never touch the others (`FR-AMN-05`). In the item editor these changes wait for "Save" (`FR-AMN-11`): the upload itself happens at once, attaching it happens on save.

**The `Photo` component** renders a plain `<img>` with `srcset`, `sizes`, width, height and the blurred preview. We do not use the Next.js image optimiser: our sizes are ready, and it would only cost processor time. The first piece on a page gets `fetchpriority="high"` and is never lazy: it is the largest content on the screen.

**Why AVIF:** at the same quality our cut-outs weigh 31 to 40 KB at 960 px instead of 79 to 121 KB as WebP, which spends more than half of its weight on the transparency; ordinary photos become 11 to 20% smaller (**measured**). On a slow phone connection the chocolate is there after 1.4 instead of 2.7 seconds. Every browser that understands our CSS reads it: Safari 16.4, Chrome 111, Firefox 128; only Edge learned it later, with 121. `effort: 3`, because the usual 4 gives the server five times the work and saves 4%.

**What an upload costs the server:** about 2 seconds of one processor core for a cut-out, 3 for a photo of 12 megapixels, and for that moment 365 MB of memory. Two at once take 590 MB, the whole app then 805 MB (**measured**). `sharp.concurrency(1)` keeps every upload on one core: with two, 95% of the pages took up to 3.4 seconds while photos came in, on this PC held to two processors, with one at most 0.2. **And two photos at a time, whoever sends them** (`inTurns(2)`): Node.js has four threads for slow work, and compressing a page or reading a photo needs one of them. When only the browser kept to two, two owners could send four at once, and 95% of the pages took up to 0.9 seconds, with eight 2.6. Now it is 0.03, as without any photo (**measured**). A photo with its own background that is more than three times as high as wide is refused, at full width it would take more than 1 GB. A cut-out may be as tall as it likes, it is framed first.

### 10.2 Framing cut-outs

Photos come from different days and people. `frameCutout` finds the solid part of the picture, ignores the soft shadow, scales it to the same optical size and lets it stand on the same line in a square frame. The code is in [services/photos.ts](../src/server/services/photos.ts) (0.4 to 0.6 seconds per photo). Two traps it already avoids: sharp's own `trim()` runs before a channel is extracted, and it cuts soft shadows into visible rectangles.

Three limits decide the size: the width, the height (otherwise an upright pack loses its top) and the area. A wide shadow runs out softly before the edge of the frame, otherwise it ends in a visible line. A picture with nothing solid in it is refused like a broken file: `VALIDATION`, field `file`.

### 10.3 The moving ground

What it is and how it must look: [DESIGN.md](DESIGN.md#5-components). How it is built:

```
src/lib/ground/shader.ts      the shader source, ported from FS in docs/design/preview.html
src/lib/ground/gpu.ts         one hidden WebGL canvas: translates the shader, draws one picture
src/lib/ground/engine.ts      one loop and a list of places: which are painted, when and with what
src/lib/ground/load.ts        loads the engine when the phone has nothing better to do
src/lib/movement.ts           "Stop the movement": the class `still` on <html>
src/components/stage/Ground   client component: registers its <canvas> with the engine, renders nothing else
src/components/stage/Stage    client component: section, CSS gradient, <Ground>, children. Tells about swipes
src/components/stage/Boxes    client component: the boxes that take turns on the home page
src/components/stage/use-turn one piece sinks, the next one rises (turn.css). Boxes and the photos of an item use it
```

```ts
// engine.ts, loaded on demand after the page has become interactive
register(canvas: HTMLCanvasElement, look: { ground: Ground; pitch: number; always: boolean }): () => void
// always: painted whenever it is in view (stages), otherwise only while it is live (tiles)
// pitch, how steeply we look down (data-a in the preview): .6 for an item with a plaque, .45 for one without, .5 in the admin
// Called again for the same canvas, the liquid melts into its new ground
setLive(canvas, live: boolean): void       // a tile is reached or left. Goes on painting for 900 ms, until the tile has faded back
light(canvas, x: number, y: number): void  // the pointer over a stage, -0.5 to 0.5. The light follows by 0.06 per frame
ring(canvas): void                         // the answer to "Add to cart", to a new box and to a press on the box
// Everything else it reads from <html>: data-theme (white or dark chocolate), the class "still" (nothing moves),
// data-at (a frozen second). So a switch only changes <html>, it need not know the engine
```

- **The page is complete without it.** The server sends the CSS gradient and the photo. The engine loads afterwards with a dynamic import and fades in. It must never delay the largest content.
- **Two sets of colours.** Every ground exists as white chocolate for light mode and as dark chocolate for dark mode (`GROUNDS` in the preview). The server does not know the theme, so the gradients come from CSS variables of `[data-theme]`, and the engine reads the theme when it starts and when it changes.
- **Every pixel costs power.** The liquid has hardly any detail, so it is drawn at 0.62 of its width in CSS pixels, at most 1,100 wide, only for what is in view, 30 pictures per second, and scaled up. **On fine screens (two device pixels per point and more, so on every phone) at its full width, and never under 390:** at 0.62 the edge of the ribbon showed steps there. P1-13 measures it on real phones (`NFR-PRF-05`).
- The perspective and the ring are calculated from the place of the piece on the screen, read once and again after a resize, not in every frame.
- Work stops when nothing is in view (`IntersectionObserver`), when the tab is hidden (`requestAnimationFrame` stops by itself) and on `webglcontextlost`. The last picture or the gradient stays.
- **The shader is translated in the background** (`KHR_parallel_shader_compile`). Asking for the result at once blocked the page for 110 ms on this PC, on a phone it would be more. Now no task above 50 ms comes from the ground, with the processor slowed down four times (measured on 2026-12-28).
- **The boxes** (`boxes.tsx`, `use-turn.ts`) hold the current box, the one that is seen while they change, and one flag, "a turn is running". The clock is the CSS animation of the line; each time it is full (`animationiteration`) the next box comes whose photo is there. No `setInterval`, no carousel package. Times and curves: [DESIGN, the turn](DESIGN.md#the-turn-of-the-boxes).
- The choice "Stop the movement" is kept in `localStorage` and wins over the device: whoever asked the device for calm sees one still picture and can start the liquid all the same. **The boxes and every other animation always follow the device** (`isCalm` in `lib/movement.ts`).
- Tests freeze time: `?at=20` works only when `APP_ENV` is not production, so screenshots are repeatable.

---

## 11. Payments

```ts
interface PaymentProvider {
  start(order: Order): Promise<{ redirectUrl: string; ref: string }>;
  readWebhook(request: Request): Promise<{ ref: string; amountFils: number; result: 'PAID' | 'FAILED' } | null>;   // checks the signature
  close(ref: string): Promise<'CLOSED' | 'PAID'>;          // nobody can pay on this page any more. PAID: they just did, the full amount
  refund(ref: string, amountFils: number): Promise<void>;
}
```

**Now: the `demo` provider.** `/checkout/pay/[token]` looks like a card page and carries a clear "Demonstration" notice. It accepts only `4242 4242 4242 4242` (works, **already filled in**, so nobody types a real card) and `4000 0000 0000 0002` (declined). The number is checked in the browser and **no card field is ever sent to the server**; only the outcome is, and it goes through `recordPayment`, the same way a real webhook will.

**Later: a real gateway.** Use the provider's hosted page, so card numbers never touch our server. Write one file that implements the interface and set `PAYMENT_PROVIDER`. An order becomes paid **only** through the signed webhook, never because the browser returned to a "success" address. Webhooks can arrive twice, late, or after the customer switched to cash: [7.8](#78-a-payment-arrives) says what happens then.

**Close the payment page before letting an unpaid order go.** `closePayments(db, orderId, now)` calls `close(ref)` for every attempt that is `UNPAID` or `FAILED` (after a declined card the same page often accepts another one), outside of any transaction. If the gateway answers `PAID`, the customer was faster than its message: it calls `recordPayment` with the amount of that attempt and answers `PAID`. This way hardly anybody ever pays for an order that no longer exists.

| Who calls it first | And if the answer is `PAID` |
|---|---|
| `changeOrder` | `ORDERED`, the order page opens |
| `switchToCash` | Nothing to switch, the order page shows the paid order |
| The timer, or reading an order whose time is over | Nothing left to do |
| The customer cancels while the order waits for payment | It is `NEW` now and may still be cancelled. The money is given back |
| The team takes it on or cancels it | `STATUS_CHANGED`, the page shows the paid order |

The demo provider always answers `CLOSED`. Ask each gateway whether it can do this before choosing one.

Card is offered when the provider is real, or outside production. In production with the demo provider only cash is shown.

Options in the UAE, to be chosen by the client. Fees are indicative, from public pages, and must be confirmed with each provider: Stripe about 2.9% + 1 AED, Telr about 2.49% + 0.50 AED; PayTabs, Network International, Checkout.com, Tap and Ziina quote per business.

---

## 12. Notifications

| Moment | Customer email | Customer push | Team push | Shop email |
|---|---|---|---|---|
| Order received (or card paid) | yes, with full details | no | yes | yes |
| Taken on by the team, although it was not paid or was cancelled | yes, as "received" | no | no | no |
| Being prepared | no | no | no | no |
| On the way, or ready at the branch | yes | yes | no | no |
| Delivered, or picked up | yes, short | yes | no | no |
| Cancelled | yes | yes | yes, if the customer cancelled | no |
| The time was changed | yes, if "Tell the customer" is ticked (it is by default) | yes, the same | no | no |
| A card order was never paid and ran out | no: nobody wants a message about something they gave up | no | no | no |
| Staff invitation, password reset | yes | no | no | no |

- Sent with `after()`, so the customer never waits for a mail server. **Every email** is written as an `OrderEvent` (type `NOTIFICATION`, with `message` = its key in `email.json`: `received`, `way`, `ready`, `delivered`, `pickedUp`, `cancelled`, `time`, `team`, and `failed`); a failure shows on the order with a "Send again" button. A later success with the same key settles it. Push is not written there: a device that is switched off is not a problem of the order. Its errors go to the log.
- Language: a customer with a login gets the one chosen in the account (`Customer.locale`), a guest the one used when ordering. Emails to the shop and invitations use `teamLocale` from the settings. Emails are plain functions returning `{ subject, html, text }`, one layout for both directions. Write "AED" in emails, because mail apps cannot show the new symbol.
- **Push** needs the visitor's permission. Ask only after they press "Tell me when it leaves" (for a pickup "Tell me when it is ready") on the order page, never on arrival. The device is tied to that one order, for guests and signed-in customers alike. The team switches it on in "You and this device"; only devices of people whose account is active get a message.
- **iPhone and iPad** receive push only if the site was added to the Home Screen (iOS 16.4 or newer). Email is therefore the channel that reaches everyone. Show the Home Screen hint only on those devices.
- Push needs a service worker (`public/sw.js`), a web manifest and VAPID keys. Pass the public key from the server, not through `NEXT_PUBLIC_`. Remove subscriptions that answer 404 or 410. On a locked screen anybody reads along: only number and time, never a name, an address or an amount. The language is the one of the page where it was switched on. At most 10 devices for one order or one person, the newest stay. **When it ends:** a customer's device with the order, or when the customer signs out of the account or deletes it, because the message leads to a page with name and address. That ends all notifications of this browser, also for orders placed there as a guest; the emails go on; a device of the team when its person switches it off or signs out there, not when only the session runs out. The devices of somebody who is switched off stay silent, and ring again when that person is switched on. New VAPID keys end all of them, everybody has to be asked again.
- The orders page of the admin also refreshes itself every 15 seconds and plays a short sound when an order has the status `NEW` that did not have it at the last look, if the sound is on. The switch stands in "You and this device", but a page is silent until somebody has touched it, so after a reload the next click on the orders allows it (`wake` in `lib/tone.ts`; for a finger the browsers count only the end of a tap). So a card order rings when it is paid, not before. No socket, no extra address.

---

## 13. Freshness

| Data | How fresh |
|---|---|
| Prices, stock, orders | Read from the database on every request |
| Open home, Shop and item page, the dashboard | Never older than 30 seconds while somebody looks at it, and asked for at once when the tab comes back (`Refresh`). Only if `/api/health` answers, so that the page stays when the connection or the server is gone |
| Most ordered | Cached for 10 minutes |
| Photos | Cached for a year, the address changes with the photo |
| Pictures for shared links | Drawn once for each cover and ground. A browser keeps one for an hour, a messenger may show the old one for longer after the cover has changed |
| The next page | Asked for when a link is pressed, never before |

`app/[locale]/layout.tsx` says `export const dynamic = 'force-dynamic'`, and `next.config.ts` switches `cacheComponents` and `partialPrefetching` off. New Next.js projects have both on, so most examples you find assume them. Our reasons:

- Stock and prices must be right on every request, and one simple rule is easier than deciding for each query.
- The security policy needs a new nonce for every page. Next.js says itself that pages prepared in advance cannot have one.
- The build needs neither a database nor any settings (**checked**).

The next major version of Next.js removes these switches. Before upgrading, plan a small project for it: security policy with hashes instead of a nonce, and `connection()` where data must be fresh.

This is fast enough: each page needs a few indexed queries. Add caching only when a measurement shows the need, and note it in [PROGRESS.md](PROGRESS.md).

**From page to page.** Until the next page is there, the old one stays, and a thin line runs through what was pressed. `Progress` stands inside our `Link`, so every link has it, and the phone menu stays open until the next page is there: nobody presses into nothing. There are no loading shapes for a whole page, so no `loading.tsx` in the shop: with one, Next.js answers unknown addresses with 200 instead of 404, and the pressed box no longer travels to its page (**checked**). Our `Link` does not load pages in advance: every page is built for its request, so asking early brings no page, only two requests and a question to the database for each link in view (**measured**: 8 requests less on the home page, the change of the page as fast as before).

**Pages that do not exist.** Unknown addresses reach our 404 page only through `app/[locale]/(shop)/[...rest]/page.tsx`, which calls `notFound()`, once for the page and once for its title. Next.js then answers with the right status and title and an otherwise empty document, and the browser draws the page (**checked**: right language and direction). The same happens when a page breaks. So `curl` shows no text there, tests must wait for it, a browser without JavaScript shows a blank page, and scripts written into the layout do not run: `Providers` starts the movement once more. They also come without a stylesheet, so `colorScheme` in `viewport` keeps them from beginning with a dark flash on a phone that is set to dark.

**Without a connection** the page stays as it is, with a line at the top. Whoever presses a link then gets the page of the browser, so typed text only survives where a page stores it (the editor of a chocolate, checkout). `experimental.useOffline` of Next.js would keep the page, but it also repeats interrupted Server Actions, and a difference in stock (7.6) must never be applied twice.

### Page weight

The limit is 200 KB of compressed script (`NFR-PRF-03`). On 2027-01-02 the landing page brought 185 KB, one chocolate 189, the list 181, the cart 187, the checkout 220 (`npm run test:speed`). An empty page of ours already carries **160 KB** (React, Next.js, next-intl, next-themes; **checked**). One Base UI dialog adds 20 KB, the short messages add 17 KB (`<Toasts />` is rendered at once, so loading it on demand saves nothing). That leaves room, but only with this rule: **what is not visible on arrival is loaded on demand** with `import()`, and a file that does not arrive is caught as in `menu-button.tsx`, otherwise the whole page breaks: dialogs, the phone menu, search, the ground engine, the photo swiper, everything of the admin.

---

## 14. Background work

`server/start.ts` starts one timer that runs every minute:

- cancels card orders whose 30 minutes are over and returns their stock: reads the ids (at most 100), and for each one `closePayments`, then `changeStatus` from `AWAITING_PAYMENT` to `CANCELLED` by `SYSTEM`. The condition on the old status makes sure that two app copies never do it twice. One broken order does not stop the others,
- removes uploaded photos that belong to no item for 24 hours, except those an old order still shows,
- deletes expired rate-limit rows,
- deletes the push devices of an order 30 days after it was finished.

Reading an expired order also expires it, so nothing depends on the timer being exact. The timer never throws: every job has its own `try`, an error is logged and the next job runs. It waits for a run to end before it starts the next one, and runs only in the server, never in scripts or tests. There is no `after()` here: what has to be told is sent at once, and the timer does not wait for it.

---

## 15. Security

| Threat | Protection |
|---|---|
| Changed prices, totals or times in the browser | The server calculates everything again, the 24 hours with its own clock (7.4) |
| Someone opens admin pages or calls admin actions | `requireRole` in every page and action, tested for every role |
| Guessing order links | 128-bit random token. Tracking by number needs the matching email too, and the numbers are drawn, not counted (`BR-23`) |
| Password guessing | Rate limits in the database, at least 12 characters, sessions end when the password changes |
| Code guessing, order spam | At most 50 boxes in one order, otherwise a single invented one could take them all. Per phone number or email: 5 orders in 10 minutes, at most 3 open cash orders. Per address (IP), in 10 minutes: 60 orders, 100 codes that do not exist, 60 searches for an order. Per email 10 searches, per order 20 tries to pay in the demonstration. **Low limits per address would hit honest customers:** hundreds of phones in one mobile network can share a single one |
| Our server calls an address that a browser has sent (notifications) | Only `https` at the services of the known browsers (`rules/devices.ts`), never a port or an address of our own network. At most 10 devices for each order or person, 60 new ones in 10 minutes per address |
| Harmful uploads | Decoded and re-encoded, own file names, served with the right type and `nosniff` |
| Injected scripts | React escapes output. Content-Security-Policy with a nonce. A CDN is told not to change a page (`CDN-Cache-Control`). No `dangerouslySetInnerHTML`, Biome watches over it. One exception: what search engines read about a chocolate (`product-data.tsx`), which is data and escapes `<` |
| Formula injection in exports | The files are real Excel files. Every text is marked as text in them, and no formula is ever written |
| Cross-site requests | Server Actions check the origin; cookies are `HttpOnly`, `SameSite=Lax`, `Secure` in production |
| Location, camera, microphone | Never asked for. `Permissions-Policy: geolocation=(), camera=(), microphone=()` |
| Stolen or fake sign-ins | Google and Apple through Better Auth with `state` and PKCE. Accounts are linked by **verified** email only. Return addresses (`?next=`) are accepted only when they start with one `/` |
| Card data | Never reaches our server: the demonstration sends only the outcome, a real gateway uses its own hosted page |
| Fake payment messages | Only the signed webhook marks an order as paid, and the amount is compared with the order |
| Someone reads another person's order | Every query of the account filters by the signed-in customer, or by the tokens in the cookie of this device, which are as good as the links to those orders. Actions of the order page take the token, never the id or number |
| Addresses that make the database fail | PostgreSQL cannot hold the character with the number 0. And Next.js breaks at a `%` that stands for nothing. `proxy.ts` answers both with 400 for every page (a file or `/api` answers 500, without harm), and the zod schemas refuse texts that contain that character |
| Leaked secrets | Only in `.env` (git-ignored) or the host's secret store. The app checks its environment at startup and never logs it |
| Personal data in logs | Log order numbers and ids, never names, phones, emails or addresses. Next.js prints the errors of pages by itself, so pages are asked for with slugs, ids and tokens only; errors of actions pass through `wire.ts` |

The policy is set in [proxy.ts](../src/proxy.ts) and works with live reload, the theme script and dialogs (**checked**). The other headers are in `next.config.ts`. Phase 6 looks at both again.

**Security is part of every task, not a phase.** Each phase file has a table with the threats of that phase, the reviewer checks them, and `/security-review` runs at the end of Phases 3, 4 and 6.

**What is kept on the visitor's device.** Nothing else, and nothing for tracking:

| Name | Where | How long | For |
|---|---|---|---|
| Better Auth session | cookie, `HttpOnly` | 30 days, then one signs in again. Neither the cookie nor its row in the database is renewed before: renewed, a copied cookie would work for as long as somebody uses it ([8](#8-sign-in-and-roles)) | Being signed in |
| `NEXT_LOCALE` | cookie | 1 year | Language |
| `orders` | cookie, `HttpOnly`, the tokens of at most ten orders, the newest first (`server/device-orders.ts`) | 90 days, or until "Forget these orders" or signing out | "My orders" of a guest, and the quiet row on the first page. An order joins when it is placed here without an account, or found with its number and email. One that is only opened by its link does not: it may be somebody else's |
| `cart` | `localStorage` | 30 days | Ids, quantities and texts, the price seen last, only to say "it was 165", the chocolate that was added last with its photo, and the token of the order placed from it with the lines it has taken ([7.4](#74-placing-an-order)) |
| `theme`, `movement` | `localStorage` | until changed | Light or dark, movement stopped |
| `turns` | `sessionStorage` | until the tab is closed | The boxes on the landing page were paused |
| `choice <address or line>` | `sessionStorage` | until the tab is closed, for a line until the cart is seen again | Quantity, the name in chocolate, extras and the text of the card for one chocolate or one line of the cart, so that they survive a change of the language |
| `unsaved <id>` | `sessionStorage` | until it is saved, discarded or left on purpose | What the owner has typed in the editor of one chocolate, so that "Back" loses nothing |
| `sound` | `localStorage`, only in the admin | until changed | Sound for new orders |
| `follows` | `localStorage` | until one signs out | The numbers of the last 20 orders that this device wants to hear about |
| `notifies` | `localStorage`, only in the admin | until it is switched off or one signs out | For whom of the team this device is notified (an id) |
| `checkout` | `sessionStorage` | until the order is placed or the tab is closed | What was chosen and typed so far |
| `left out` | `sessionStorage` | until the cart has opened | What "Order it again" could not put into the cart |
| `order key` | `sessionStorage` | until the shop has answered, or the tab is closed | The key of a press that got no answer, and what was sent with it ([7.4](#74-placing-an-order)) |

All limits stand in one place, `lib/limits.ts`. With `APP_ENV=local` the numbers **per 10 minutes** (P3A-06) are a hundred times higher, the business rules such as 3 open cash orders or 50 boxes are not, otherwise browser tests and a demonstration would lock themselves out; the test of the limiter passes its own number.

Behind Caddy take the client address from `X-Forwarded-For`, and only because Caddy sets it. Without Caddy, Next.js fills it in itself. With a second proxy or a CDN in front, the header holds several addresses, and Better Auth then puts **all visitors into one single count** unless `advanced.ipAddress.trustedProxies` names the proxies. If the public address differs from the app's own, list it in `serverActions.allowedOrigins`.

---

## 16. Scaling

Nobody knows how many people will come at once, for example on the evening before Eid. So the app is built to be multiplied from the first day, without being bigger than needed today. **Target now: 200 people shopping at once on one server** (`NFR-PRF-02`), proved by the load test in Phase 3 and again in Phase 6.

**What makes it possible, and must stay true in every task** (the reviewer checks it):

| Rule | Why |
|---|---|
| Nothing important lives in the memory of the app: sessions, limits, orders, bookings are in the database | A second copy can start at any time |
| Two things may be remembered in memory, because it harms nobody if two copies differ: "Most ordered" (10 minutes) and the finished pictures for shared links (they never change, a new photo has a new key) | Everything else, also the settings, is read fresh |
| Every page needs a fixed number of queries, however many orders or clients exist. No query inside a loop | The page of the busiest day is as fast as the first |
| Every list in the admin is limited to 50 rows in the database (not chocolates and discount codes, a shop has few of them, and not what one day needs whole: the numbers of new orders, and what is to be prepared). "Needs attention" on the dashboard has no limit either: late orders, failed emails of running orders and payments to give back are few, and the page folds them after the eighth. Every sort and every filter has an index, except "Goes to" (14 ms among 50,000 orders, none is needed), the clients, whose sums are made of all orders (30 ms for 7,734 clients with 50,000 orders, 40 to 50 for 20,000, the last page 68), and the payments to give back, where every paid one is compared with its order (75 ms among 21,000). A search for words reads all orders, but only one column of them: at most 50 ms among 50,000, everything else in the list of orders at most 20 ms on its first pages | Same reason |
| Transactions are short, lock in one order (7.4) and never wait for the network | Buyers do not wait for each other |
| Emails, push and payment pages come after the transaction | A slow mail server never blocks a sale |
| Nobody waits for ever for the database: 10 seconds for a connection, 15 for an answer, and after 12 PostgreSQL itself ends a transaction (`server/db.ts`) | A database that is there and silent gives an error page with "Try again" after 25 seconds, an order an answer after 40 at most. When it is back, so is the shop, without a new start (**tried** with 20, 30 and 35 seconds of silence, the long ones in the middle of an order). The 12 seconds have to lie between the 10 of Prisma and the 15: without them an order that was given up stays open, and the next customer gets its connection |
| Photos have an address that never changes its content | Browsers and a CDN keep them, the app sends each one once |
| What two copies must not do twice carries its condition inside the statement (`UPDATE ... WHERE status = $expected`) | The minute timer may run in every copy, the second one finds nothing left to do |

| Step | When | What to do |
|---|---|---|
| **1. One server** | Now | One app container, one database |
| **2. Bigger server** | Processor or memory stays above 70% at busy hours | Resize it. Nothing changes in the code |
| **3. Two or more app copies** | One is not enough, or updates must not interrupt | Start more containers of the same image behind Caddy. Needs: the same secrets everywhere, shared photo storage (S3, one new file behind the storage interface), and the build settings of P7-01 that let two versions run side by side during an update |
| **4. Managed database** | Backups and uptime matter more than cost | Copy the data, change `DATABASE_URL` |
| **5. CDN for photos** | Visitors far away, or many photos | Put a CDN in front of `/media`, which already sends the right headers |

Connection budget: each app copy opens at most 20 database connections (`max: 20` on the adapter's pool). PostgreSQL allows 100 by default, so up to four copies fit before a pooler such as PgBouncer is needed. **The pooler has to pass on `transaction_timeout`** (`server/db.ts` sends it with every connection). Some refuse it, some can be told to ignore it. Ignored, an order that was given up can stay open in the pool, and the next customer lands in it (P6-01). If it cannot pass it on, set it for the user of the database instead: `ALTER ROLE … SET transaction_timeout`, and give the migrations another user then, because one of them may take longer.

**Not built today on purpose:** Redis, a queue, read replicas, micro services. The steps above come first and need no new code.

---

## 17. Configuration

`src/lib/env.ts` checks all of this with zod. If something is missing or unsafe, `server/start.ts` writes a readable message and **ends the process**. Without that step Next.js keeps running and answers every page with an error (**checked**). While building, the check is skipped, because an image is built without settings. **So nothing may read a setting while its file is loaded, only inside a function:** `tests/integration/image.test.ts` loads every file of the server like that. Never read `process.env` anywhere else.

| Variable | Example | Notes |
|---|---|---|
| `APP_ENV` | `local` | `local`, `staging` or `production`. With an `https` address `local` refuses to start: its limits are for this PC only |
| `APP_URL` | `http://localhost:3000` | Used in emails and links |
| `DATABASE_URL` | `postgresql://shop:shop@localhost:5432/shop` | |
| `BETTER_AUTH_SECRET` | 32 random bytes | Different per environment |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | empty at first | Empty hides the button |
| `APPLE_CLIENT_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` | empty at first | Needs a public HTTPS address |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | `localhost`, `1025`, empty, empty | Mailpit locally |
| `MAIL_FROM` | `LAYL <hello@example.com>` | |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | generated once | `npx web-push generate-vapid-keys`. The subject begins with `mailto:` or `https://`, checked at the start |
| `PAYMENT_PROVIDER` | `demo` | |
| `UPLOADS_DIR` | `./uploads` | The folder of the photos |
| `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`, `NEXT_DEPLOYMENT_ID` | 32 random bytes in base64, the commit | **For building the image, not for running it.** From Phase 7 on (P7-01), so that forms opened before an update still work after it |
| `DB_PASSWORD` | `shop` locally | Used by the Compose files only. On a server it must be set, `compose.prod.yaml` refuses to start without it |
| `OWNER_EMAIL`, `OWNER_PASSWORD` | set by hand | Used once to create the first owner |
| `DEMO_SIGN_IN` | `true` locally | Refused in production |

**Do not use `NEXT_PUBLIC_` variables.** They are baked in at build time, so one image could not serve two environments. Pass values from a Server Component instead.

---

## 18. Docker and commands

[compose.yaml](../compose.yaml) and [Dockerfile](../Dockerfile) run on this PC since 2026-12-30 (P0-11). The image of the app has 325 MB, the one for migrations and the owner script 2.2 GB, because it holds all packages. The app needs 75 MB of memory when it starts and 515 to 606 MB with 200 visitors and an owner at work, measured for five minutes with 50,139 orders (P6-01). On 2026-12-30, with the samples only, it was about 170.

**The server has its own files and its own document:** [compose.prod.yaml](../compose.prod.yaml), [compose.caddy.yaml](../compose.caddy.yaml), [Caddyfile](../Caddyfile), and [SERVER.md](SERVER.md) for setting it up, bringing a new version and going back.

Traps:

- `next build` copies a `.env` it finds into the finished package. `.dockerignore` keeps it out of the image; never remove that line.
- **`stop_grace_period: 30s` must stay at the app and the database.** Next.js answers every open request before it ends, but Docker cut it off after 3 seconds here, and whoever was ordering in that moment got no answer (**checked**: a page that had to wait 6 seconds came complete, and nobody new was let in).
- **Whatever holds a secret or a sign-in has to stand in `.gitignore` and in `.dockerignore`.** The image for migrations copies the whole folder: until 2026-12-30 the sign-ins of the browser tests were inside.
- `.gitattributes` with `* text=auto eol=lf`. Windows line endings break shell scripts inside containers.
- **A migration of more than one statement needs `BEGIN;` and `COMMIT;`.** Prisma does not put it into one transaction: when the second statement fails, the first one stays (**checked** in P7-01). `tests/unit/migrations.test.ts` watches over it.
- **A page that was open before an update may ask for a file that the new version no longer has.** What is loaded late (menu, dialogs, calendar) goes through `orRenew`, which reads the page again in this case.
- PostgreSQL 18 wants the volume at `/var/lib/postgresql`, not `.../data`.
- `outputFileTracingIncludes` for `sharp` in `next.config.ts` must stay. Without it the finished package starts normally and fails at the first photo upload (**checked**).
- The lock file made on Windows already contains the packages for Alpine Linux (**checked**). If `@img/sharp-linuxmusl-x64` is ever missing, create the lock file once inside a `node:26-alpine` container.
- `docs/` and `tests/` are not in the image. Whatever the sample data needs must live in `prisma/`. The build checks every `.ts` file it finds, so a settings file that imports from `tests/` must be in `.dockerignore` too, like `vitest.config.ts` (**checked**: without that line the image could not be built).
- `npm run dev` and the app in Docker share the database, the photo folder and port 3000. Stop one before starting the other.
- `next/font/google` downloads fonts while building, so the build needs internet access.
- **`CDN-Cache-Control` in `proxy.ts` must stay.** Cloudflare hides every email address in a page and adds a script that shows it again. Our security policy refuses that script, and React has to throw away the page and build it once more (error 418). With `no-transform` in this header it leaves the page alone (**checked** through the tunnel of `npm run phone`). **Never write `no-transform` into `Cache-Control`**: Next.js, and Caddy too, then send every page uncompressed, the home page with 64 KB instead of 17.
- **The address of `npm run phone` lives as long as its tunnel.** A restart of Docker or of the PC ends it, and the next start brings new addresses. Until the internet knows a new one it can take ten minutes: on 2026-12-30 it took eight, and until then every name server said that it does not exist. The service is meant for trying things out and promises nothing, so it never replaces the server of P7-01.

| Command | Does |
|---|---|
| `docker compose up -d` | Database and mail |
| `npm run dev` | The app with live reload. Creates the Prisma client first. Another port: `npm run dev -- -p 3001`, and the same port in `APP_URL`, otherwise nobody can sign in |
| `npm run build` then `npm start` | The finished app without Docker, the same package the image contains. The port follows `APP_URL` |
| `docker compose --profile app up --build` | Everything in Docker, like production |
| `npm run check` | Prisma client, route types, format, lint, types, unit and integration tests. **Run before every hand-over** |
| `npm run fix` | Repairs format and simple lint findings |
| `npm run test:unit` / `test:int` / `test:e2e` / `test:load` | One kind of test |
| `npm run db:migrate -- --name <what>` | Create and apply a migration |
| `npm run db:deploy` | Create the Prisma client, which a fresh copy does not have yet, and apply the migrations that exist, as production does |
| `npm run db:seed` / `db:reset` | Sample data / **deletes everything**, then tables, settings, owner and sample data. Prisma asks an agent for the client's yes each time |
| `npm run db:fill` | A shop with a busy year behind it, 50,000 orders in a database of its own, `fill_test`, to measure how fast the pages are then. One minute. Afterwards it says how to open this shop |
| `npm run owner:ensure` | Creates settings and the first owner if missing |
| `npm run phone` | A copy of the shop with a public address and HTTPS, to try it on any phone, with its own database, photos and mailbox. Again: brings the running copy up to date, address and data stay. It prints the addresses, name and password of the owner stand in `.env.phone`. `npm run phone -- stop` ends it. Invented data only |
| `npm run shots` | Pictures of the first screen of every page at 390 × 664, 360 × 600 and 1440 × 900, in both languages and themes, for the design loops. `-- "item\|menu"` takes only these pages, also in the two rows below |
| `npm run test:layout` | Every page at the 14 screen sizes of [DESIGN](DESIGN.md#screen-sizes), small ones first, two of them once more with text at 200%, in both languages, at 390 and 1440 in both themes: sideways scrolling, cut-off text, small targets, contrast on paper, script errors, the main action visible without scrolling. Two of the phones are iPhones: nothing behind the camera or on the home line. On phones also: the whole first answer visible, the main action in reach of the thumb, no bar on top of the footer, fields of at least 16 px, the header leaves and returns. On its side, and with text at 200%, one may have to scroll for the main action |
| `npm run mails` | All emails in both languages as files in `shots/mails/`, to look at |
| `npm run test:glass` | Contrast of every text on the moving stage, measured in pixels at 10 moments, and on the still picture of the admin, in white and in dark chocolate, in four widths from 360 to 1440 px |
| `npm run test:speed` | What a customer on a phone with slow 4G waits for, in both languages: until the largest thing is there, what jumps, how fast a tap answers, and the weight of scripts and photos. The targets are in `NFR-PRF`. Needs the finished build and a quiet PC |
| `npm run backup` | The database and the photos into `backups/<date>/`, the 14 newest stay ([19](#19-backup-export-moving)). Without Node.js, on a server: `docker compose run --rm backup` |
| `npm run restore -- <folder>` | Puts a backup back, over everything that is there. Asks for the name of the database first. Stop the app before |

`shots`, `test:layout` and `test:glass` need the running app, and so does the accessibility test. **All four read `scripts/pages.mjs`: whoever builds a page adds it there**, with what the server answers and what a phone shows before anything is scrolled. An address that answers something else stops the tool, so nobody measures "not found" by mistake. They look at the finished build (`npm run build && npm start`): in development Next.js lays its own window over the page, and axe stumbles over it.

---

## 19. Backup, export, moving

- **Backup:** `scripts/backup.sh` runs in a small container with the tools of PostgreSQL, so a server needs nothing but Docker, and a managed database is saved in the same way, as long as the image of both services in the compose file has the major version of that database. It writes the database and the photos into `backups/<date>/`, with a checksum of both, and reads the dump once from beginning to end. The folder gets its name only when everything in it is whole, and only then the oldest ones go, so a failed backup never costs a good one. On the server `scripts/nightly.sh` runs it every night and makes one encrypted copy that can leave the server (P7-06, [SERVER](SERVER.md#the-copies-of-the-night)).
- **Restore:** `scripts/restore.sh` checks the checksums, asks for the name of the database, and puts the database back in **one transaction**: all of it, or everything stays as it was. Photos are added, none is removed. A backup that is older than the app needs `migrate` afterwards (**checked** with one that was three migrations behind).
- **Export for the owner:** orders and what is in them, clients, and stock as Excel files, from the admin. No CSV, because Excel puts one with commas into a single column where Windows is set to Arabic. `server/excel.ts` writes the file itself. Whoever changes it checks the result against the official schema (ISO 29500) with `docs/reference/check-excel.ps1`, which also says where the schema comes from: Excel forgives nothing and only says that the file is broken.
- **To another PostgreSQL, on a server or in a cloud:** create it with version 18 or newer (a dump does not go back to an older one), `npm run backup`, then `docker compose run --rm -e DATABASE_URL=<the new one> restore <folder>`. **Never without the `-e`:** in `compose.yaml` the services always work on the database beside them, whatever stands in `.env`, and so does a later `backup`. `npm start` and the server (P7-01) read `.env`, there the new address is entered once. No code change: the app knows its database only through this one setting (**checked** in P6-06: one finished build, the samples of this PC moved into an empty database, all 22 tables and 3,104 photos the same, and orders placed there in a browser).
- **To Microsoft SQL Server:** possible, because Prisma supports it, but it is a small project. Enums and the lists (allergens, emirates, closed dates) need another form, the raw SQL in 7.4 and `fold` need a T-SQL version, and all migrations start again. PostgreSQL already is a full SQL server, so there is no technical need to switch.

---

## 20. Testing

| Kind | Tool | What it proves |
|---|---|---|
| Unit | Vitest | Pure rules: every worked example of [REQUIREMENTS 2](REQUIREMENTS.md#2-business-rules), the 24 hours, codes, statuses, phones, digits, dates |
| Integration | Vitest and a real PostgreSQL database `shop_test`, created by itself at the first run | Services: ordering, stock, codes, statuses, roles, linking a guest to a login |
| End to end | Playwright | Whole journeys in a browser, by touch on a phone size first (390 × 664, English and Arabic), then with a mouse on 1280 × 720. All other sizes are measured by `test:layout`. `team.setup.ts` signs in an owner, somebody of the staff and a customer once for all tests, and `database.ts` makes and takes away what a test needs. So they write into the database of the app: never point them at real data. What changes the shop for everybody, or really sells boxes, runs alone and after all others: the files of `ALONE` in `playwright.config.ts` |
| Accessibility | axe inside Playwright, plus `npm run test:layout` and `test:glass` | No serious problem on any page, in both themes. axe cannot judge text over a moving picture, the pixel test can |
| Load | Two scripts of our own | 200 shoppers at once; many orders for little stock |

Tests that must exist before launch, because these mistakes cost money. The numbers are used in the [phase files](PHASES.md):

| # | Test | Task |
|--:|---|---|
| T1 | 50 simultaneous orders for an item with 10 in stock: exactly 10 succeed, stock ends at 0 | P3A-03 |
| T2 | The same key sent 5 times at once: one order for all five, and one of the answers says that it is new | P3A-03 |
| T3 | A total changed in the browser is refused | P3A-02 |
| T4 | Cancel twice at the same time: the stock comes back once | P3A-04 |
| T5 | The last use of a discount code, claimed by 10 people at once: one succeeds | P3A-03 |
| T6 | A time with 1 place left and 5 deliveries at once: one succeeds, and a pickup for the same time still works | P3A-03 |
| T7 | Staff cannot open, call or export anything meant for the owner | P2C-02, grows with every admin task |
| T8 | A guest order appears after signing in with the same email | P4A-02 |
| T9 | Nobody can sign up with a password, nobody manages people or gets another role through the addresses of the library, guessing passwords is slowed down, ten phones behind one address can sign in | **exists** in `tests/integration/sign-in.test.ts` |
| T10 | An order of two items, the second one sold out: refused, and the stock of the first is unchanged | P3A-02 |
| T11 | The same key twice at once, with 1 in stock and a code that works once: one order, and **both** answers show it | P3A-03 |
| T12 | A payment reported twice; after the 30 minutes, with and without stock left; after switching to cash; after the customer cancelled: always the row of [7.8](#78-a-payment-arrives) | P3A-05 |
| T13 | Two owners who remove each other at the same moment: one owner is left | **exists** in `tests/integration/team.test.ts` |
| T14 | Two lines with the same item and different names, together more than the stock: refused | P3A-02 |
| T15 | A time that begins in 23 hours and 59 minutes: refused with `SLOT_TOO_SOON`, whatever the browser sent. In exactly 24 hours: accepted. The same for a pickup with its own hours | P2A-02, P3A-02 |
| T16 | A pickup pays no delivery, with one item and with ten. At a branch that is closed or that nobody knows it is refused | P3A-02 |

Never replace the database with a fake one in these tests; the locking *is* what we test. Browser tests use Microsoft Edge, which is already on this PC, and, for the way from a chocolate to its order, **WebKit, the engine of Safari on every iPhone** (project `iphone`, since 2026-12-29 with the client's yes). A new PC needs it once: `npx playwright install webkit`. Firefox joins in Phase 6. WebKit on Windows is close to an iPhone but not the same: it shows no AVIF, so no photo and no turn of the boxes, its Tab key passes over links as in Safari, and keyboard, home line and address bar can only be judged on a real one.

**How much to test:** every business rule, every edge case of the phase files, every way money or stock can go wrong. Not: that React renders a text, that a library works, that a constant is a constant.

---

## 21. Sample data

The content is written and lies in [prisma/sample-data.ts](../prisma/sample-data.ts): `ITEMS`, `PHOTOS`, `CODES`, `CLIENTS`. `prisma/seed.ts` puts it into the database. `npm run db:seed` is safe to run twice: it skips what exists, by `slug`, `code` and `email`, and saves a photo again whose files or row are gone. It is meant for samples that nobody has edited: whoever moves their photos or changes the address of a box gets a photo twice or an error. With `APP_ENV=production` it refuses. All names, texts and prices are placeholders until the client sends the real range.

| Item, always 15 pieces | Arabic | Price (AED) | Stock | Ground | Notes |
|---|---|--:|--:|---|---|
| The Evening Box | علبة المساء | 165 | 60 | Chocolate | place 1, name in chocolate, more than one order can have |
| The Rose Box | علبة الورد | 155 | 14 | Raspberry | place 2, name |
| The Garden Box | علبة البستان | 155 | 16 | Pistachio | place 3, name |
| The Saffron Box | علبة الزعفران | 175 | 21 | Saffron | place 4, name, "New" |
| Raspberry and rose | توت وورد | 140 | **3** | Raspberry | "Only 3 boxes left" |
| Pistachio and orange blossom | فستق وزهر البرتقال | 135, was 150 | 30 | Pistachio | on offer |

**Codes:** `WELCOME10` 10% off, once per client. `EVENING25` 25 AED off from 150 AED, only on Omar's account. `EID15` 15%, at most 60 AED, switched off.
**Extras, delivery times, settings:** created by `npm run owner:ensure`: gift ribbon 10, greeting card 8 with its question; four times from 10 am to 10 pm with 12 deliveries each; Dubai, Sharjah and Ajman; 30 AED, free from 4 items; 24 hours ahead. **The three branches come from the samples only**, because they are invented: a real shop begins without pickup, until the owner types a real one.
**People:** one owner from `.env`, six invented clients at `example.com`, each there since the day of their first order.
**Orders:** the seed of Phase 3 adds about 40 orders of the last 30 days, so that the dashboard has something to show, among them one for today, one late, one with a changed time, one cancelled, two pickups and one with a payment to give back.

**Photos:** `design/assets/*.webp`, transparent background. They were rendered for this project with our own code, so there is nothing to license and nothing to download. The ten that `PHOTOS` names are copied to `prisma/photos/`, because the image does not contain `docs/`. The seed sends them through the normal upload path, which also tests it. Real photos of the real chocolates replace them before launch.

---

## 22. Decisions

New decisions go into the log in [PROGRESS.md](PROGRESS.md); the lasting ones are added here.

| # | Decision | Alternatives | Why |
|---|---|---|---|
| 1 | One Next.js app for shop and admin | Separate API, separate admin app | Half the code, one deploy, shared rules |
| 2 | PostgreSQL in Docker | SQLite, MySQL, SQL Server, MongoDB | Many buyers at once, real locking, every cloud offers it |
| 3 | Prisma 7, not 8 | Prisma 8, Drizzle | Better Auth and the client package do not support 8 yet; Drizzle's version 1 is not final |
| 4 | Better Auth | Auth.js, Clerk, Auth0 | Runs in our own database, no monthly fee, covers Google, Apple and team passwords |
| 5 | Guests in their own table | Guests as users | A guest can later sign in with Google and keep their orders |
| 6 | Server Actions instead of an API | REST, tRPC | Less code. A mobile app could later get an API on top of the same services |
| 7 | Read fresh, cache almost nothing | Cache everything, clear on change | Stock must be right immediately; the shop is small enough |
| 8 | Cart in the browser | Cart in the database | No writes for people who only look. Can move later |
| 9 | A timer inside the app | Queue, cron container | One job a minute does not justify another service |
| 10 | Own photo sizes | Next.js image optimiser, image service | Predictable, no processor load per visit |
| 11 | Emails and push without a queue | BullMQ, a paid service | Failures are visible on the order and can be sent again |
| 12 | No animation library | motion, GSAP | CSS and React's `ViewTransition` cover the design |
| 13 | Demo payment behind an interface | Wait for the gateway | The client sees the full journey now, and swapping is one file |
| 14 | Moving ground as one small shader | A looping video, three.js, animated CSS gradients | A video needs one large file per colour, cannot react to the piece's place and shows its seam. three.js is a large library for one flat plane. Gradients look like gradients |
| 15 | The server frames every cut-out | Let the owner crop, fixed photo rules | The same optical size and foot line without any work for the owner. Tested, see `server/services/photos.ts` |
| 16 | The cart is a page, not a drawer | An overlay on every page | One implementation, the Back button works, no focus trap. The stage shows the item added last, so from an item page it still looks as if only the slab changed. The client asked for a cart that shows all items at a glance, so it holds rows and a total, nothing else |
| 17 | `/shop` and `shop` as neutral technical names | The brand or product name | Name and range changed once already. Addresses and databases should not |
| 18 | Cache Components and partial prefetching off | The new defaults of Next.js | Right stock on every request, a nonce for every page, one rule instead of many. To be revisited with the next major version |
| 19 | A tested starter instead of `create-next-app` | Run the generator and adapt | The generator switches on what we switch off and brings older tools. The starter was built and run as a whole |
| 20 | The language switch reloads the page | A switch without reload | Language, direction and fonts of the whole document change. Works without JavaScript and without errors |
| 21 | House rules as tests | Rules only in documents | Several agents work at once. A failing test is read, a sentence is not |
| 22 | Phone first, one bar with the next step at the lower edge | Desktop first and shrink it, a row of icons at the bottom | The client expects mostly phone users. One hand, one thumb, one next step. A row of icons would add five choices to every page |
| 23 | Light mode is white chocolate with ribbons of milk chocolate, dark mode is dark chocolate | One dark stage for both modes, plain white liquid | **Approved by the client on 2026-12-28.** Text and buttons are the same on stage and paper, which is less code |
| 24 | `position: sticky` for bars, no `interactive-widget` | `position: fixed`, resizing with the keyboard | Safari on iOS 26 can leave fixed bars in the wrong place after typing, and does not know the setting. See [DESIGN, traps](DESIGN.md#technical-traps) |
| 25 | One place that marks an order as paid | Payment logic in the webhook and in the pages | A payment can come twice, late or after a change of mind. One table answers all cases ([7.8](#78-a-payment-arrives)) |
| 26 | Guest first inside Instagram and similar apps | The same three buttons everywhere | Google refuses to sign in there. A dead end on the first tap would lose the customer |
| 27 | Six items: no categories, no search, no filters. Since 2026-12-30 a page of its own with all of them, on the client's wish | A full catalogue | The client: *"the items in the whole store will be only 6 items"*. The Shop page is the catalogue. The database would hold more items; the pages would need a new look then |
| 28 | Four boxes take turns on the landing page | Tapping only, a slider package | The client's wish. The clock is a CSS animation, so pausing, reduced motion and a hidden tab cost no code |
| 29 | A reviewer agent after every task, at most two rounds | Review at the end of a phase, or not at all | The client's wish. Small changes are reviewed well, large ones are not. Two rounds are enough to find what matters and few enough to keep moving, see [PHASES](PHASES.md#the-reviewer) |
| 30 | No saved addresses, the last delivery fills in the checkout | An address book | Nobody missed it in the walks. One page, one table and three forms less |
| 31 | Price and stock on the item itself, no table for sizes | A table with one row per item, "in case sizes come back" | The client: all boxes have the same size. One table, one lock and one step less in every order. Sizes can be added again with a migration, like anything else |
| 32 | Pickup is a mark on the order | A second kind of order, statuses of its own | The same stock, payment, messages and list. Different are the address, the fee and a few words |
| 33 | The 24 hours count to the beginning of a time, are checked by one function for the item page, the checkout and the server, and are a number in the settings | Counting to its end, a fixed rule in the forms | "It takes at least 24 hours" is then true for the first minute of every time. The forms cannot differ from the server |
