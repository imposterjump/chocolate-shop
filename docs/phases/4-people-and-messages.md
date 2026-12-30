# Phase 4: People and messages

**Goal:** customers can sign in and find their orders, the team works through the day, everybody is told what happens.
**Afterwards one can see:** Google sign-in, the account, the order desk on a phone, emails in both languages, notifications in the browser.
**Read first:** [ARCHITECTURE](../ARCHITECTURE.md) 7.5, 8, 11, 12, 15. [PAGES 3.1](../PAGES.md#31-home--), [3.9, 3.10](../PAGES.md#39-sign-in--sign-in), [4.3, 4.5](../PAGES.md#43-orders--adminorders--owner-and-staff), [5](../PAGES.md#5-emails-and-notifications).
**Needed from the client:** a Google account for the sign-in settings, see P4A-01. Without it everything else can still be built with the demonstration sign-in.
**Order:** 4A, 4B, 4C, then the end of the phase.

**Contents:** [4A Customers](#4a-customers) · [4B Order desk and clients](#4b-order-desk-and-clients) · [4C Messages](#4c-messages) · [End of the phase](#end-of-the-phase) · [Edge cases](#edge-cases) · [Security](#security) · [Ready for many](#ready-for-many) · [Gate 4](#gate-4) · [Traps](#traps)

---

## 4A Customers

### P4A-01 · Google, Apple and the demonstration sign-in

**Read:** [ARCHITECTURE 8](../ARCHITECTURE.md#8-sign-in-and-roles), the Google and Apple pages of Better Auth. **Files:** `server/auth.ts`, `server/apple-secret.ts`, `server/demo-sign-in.ts`, `queries/providers.ts`

1. **Google:** `socialProviders.google` only when both keys are set, `prompt: 'select_account'`. **The client** creates the credentials in the Google Cloud console and puts them into `.env` themselves: type "Web application", origin `http://localhost:3000`, redirect address `http://localhost:3000/api/auth/callback/google` (exactly, to the letter), consent screen "External" with the shop's name, only `email`, `profile`, `openid`. Write these steps into HANDOFF when this task begins. Never ask for the keys in chat.
2. **Apple:** the same shape, built and tested with invented keys only as far as the redirect. The client secret is a signed token (ES256, `node:crypto`), made when the server starts, valid 180 days, renewed by a restart. `https://appleid.apple.com` in `trustedOrigins`. Apple works only in Phase 7.
3. **Linking accounts:** `accountLinking: { enabled: true }` **without** `trustedProviders`. Then Better Auth links only when the provider says that the email is verified.
4. **Demonstration:** a small plugin of our own with one endpoint `/sign-in/demo` that signs in `omar@example.com`, loaded only when `DEMO_SIGN_IN` is true. Take the plugin `anonymous` in `node_modules/better-auth/dist/plugins` as the pattern for creating the session and the cookie. `env.ts` already refuses it in production.
5. `signInWays()` tells the pages which buttons to show.

**Tests:** without keys no button and the address answers with an error · `/sign-in/demo` does not exist when it is switched off · an unverified email does not link · a customer who signs in with Google never gets another role than `customer`.
**Commit:** `P4A-01 Google, Apple and demonstration sign-in (FR-ENT-03, 04)`

### P4A-02 · Guest orders move into the account

**File:** `services/customers.ts`: `linkCustomer(db, user)`

1. Called after each sign-in (`databaseHooks.session.create.after`), the first one included. Only for role `customer` with `emailVerified`.
2. Email in lower case. Customer with this `userId` exists: done. Customer with this email and without `userId`: set it. None: create one with name and language. Two at the same time: `skipDuplicates`, and the second one finds everything done.
3. Name and phone of the guest stay as they are. **Decided on 2026-12-29:** somebody else may have ordered with this email, but then the owner of the email sees that order with the same number anyway.

**Tests: T8** · unverified email: nothing moves · two sign-ins at once · a customer who already has an account and orders as a guest with the same email: the order is on the account at once, because `placeOrder` finds the same `Customer`.
**To know:** whoever types a wrong but existing email as a guest shows that order to the owner of the email. The confirmation email goes there too. That is the same in every shop with guest orders.
**Commit:** `P4A-02 guest orders move in (FR-ENT-06)`

### P4A-03 · Sign-in in the shop

**Read:** [PAGES 3.1 state 2](../PAGES.md#31-home--), [3.9](../PAGES.md#39-sign-in--sign-in). In the preview: `home&pane=first`. **Files:** `components/shop/entry/*`, `sign-in/page.tsx`, `lib/in-app-browser.ts`, `lib/next.ts`, `server/actions/entry.ts`

1. **Welcome slab** on the first visit (no `entry` cookie, not signed in, no running order). Google, Apple, **Continue as guest** as the last and strongest. The boxes take turns behind it, without lines and words.
2. **Continue as guest** sets `entry` for 180 days and gives way to the boxes without a page load. Without JavaScript it is a form that does the same.
3. **`/sign-in?next=`**: `safeNext(value)` accepts only addresses that start with one `/`, not with `//` or `/\`, and leads to `/` otherwise. Tests for `https://…`, `//evil`, `/\evil`, `%2F%2Fevil`, an address with line breaks.
4. After signing in back to the same page. Cart and checkout stay, they are in the browser. Cancelled at Google: `home.welcome.cancelled`.
5. **Header, phone menu, footer:** "Sign in", or the first name (at most 12 characters, then "…"), which leads to `/account`. **Sign out** in the account. On phones the language stands in the place of the cart as long as the cookie `entry` is missing and the cart is empty.
6. **Inside Instagram, TikTok, Facebook:** `isInAppBrowser(userAgent)` on the server. Guest first, `home.welcome.inApp` with "Copy link" instead of Google. Copying needs HTTPS or localhost; without it the address is shown selected.

**Tests:** user agents of the five apps and of Safari, Chrome, Samsung Internet · browser: guest path, demonstration path from the checkout with everything still filled in.
**Commit:** `P4A-03 sign-in in the shop (FR-ENT-01, 02, 05, 07, 08)`

### P4A-04 · Account

**Read:** [PAGES 3.10](../PAGES.md#310-account--account). In the preview: `account`. **Files:** `account/page.tsx`, `components/shop/account/*`, `queries/account.ts`, `server/actions/account.ts`

1. `requireCustomer()` in `session.ts`: nobody → `/sign-in?next=/account`. Team members have no account page: they go to the admin.
2. Running orders large, earlier ones as rows, 10 at a time (`?show=20`).
3. **Your codes:** assigned to this customer, still working (`checkCode` without the minimum), as sentences. "Use it" puts the code into `sessionStorage` for the checkout.
4. **Details:** name, mobile, language. The email cannot be changed, it belongs to Google or Apple.
5. **Delete:** dialog, then `deleteAccount` in one transaction: codes, the devices on their orders, sessions, accounts and the `User` are deleted. The `Customer` stays for the books **without personal data**: email `deleted-<id>@invalid.example`, name "–", no phone, no `userId`. Orders keep their own address, as the law about invoices asks. With open orders: say so first, they go on.

**Every query filters by the signed-in customer.**
**Tests:** customer A asks for an order of B in every way (address, action, "Order it again") · deleting: login gone on all devices, orders still in the admin, signing in again starts empty · details with invalid mobile.
**Commit:** `P4A-04 account (FR-ACC-01, 03 to 05)`

### P4A-05 · The shop knows its customers

1. **Checkout filled in:** name, mobile and email from the `Customer`, so that a change in the account counts. Delivery or pickup as in the last order that was not cancelled (pickup only while it is offered, and with the branch of that order if it is still active, otherwise none is chosen). The address from the last **delivery to themselves** that was not cancelled (the address of a gift belongs to its receiver): emirate (only if still active), area, line. Never the recipient of a gift, never the note. What was typed before wins.
2. **Codes of the account** as rows above the field, one tap applies. Those that do not fit say why with the text of their error code.
3. **"Order it again"** (`orderAgain`, through the action `repeatOrder`, with the link of the order): lines with today's prices, texts included, what is gone is named in `cart.leftOut`. Uses `quoteCart` from the quote. The cart is added to, not replaced.
4. **Home stage state 3:** "Welcome back" once per visit (cookie `greeted`, session). **State 1** for somebody who is signed in: of all their orders the one that is due next (`getRunningOrder` knows only the cookie `last_order` so far).
5. **Order page of a guest:** the block `order.save.*` with the sign-in buttons.

**Clock:** a returning customer orders in under 30 seconds and four taps.
**Edge cases:** last order from an emirate that is closed now · last order a pickup, and its branch or every branch is closed now · only pickups so far (no address yet) · everything in the last order is sold out ("See all chocolates" instead) · two browsers, two languages · a name for a box that has no plaque any more.
**Commit:** `P4A-05 the shop knows its customers (FR-CHK-09, FR-DSC-02, FR-HOM-08, FR-ACC-02, FR-ORD-07)`

---

## 4B Order desk and clients

### P4B-01 · Order desk: list and new orders

**Read:** [PAGES 4.3](../PAGES.md#43-orders--adminorders--owner-and-staff). In the preview: `orders`. **Files:** `orders/page.tsx`, `components/admin/orders/{list,tabs,arrivals}.tsx`, `queries/order-desk.ts`

1. **Tab "All"** is one list, 50 per page: three groups, one after the other. What has to be made (`NEW`, `PREPARING`) and what the team waits for (`AWAITING_PAYMENT`, `OUT_FOR_DELIVERY`) by `dueFrom`, what is over by `placedAt`, newest first. One query for each group that the page touches: a group of `n` orders is skipped if the page begins after it, and the next one fills up what is left of the 50 (changed in P4-01, before it was two groups). Other tabs: one status, 50 per page. Numbers next to the tabs from one `groupBy`, only for unfinished statuses.
2. **Row:** due time with `whenText`, "late" once `dueUntil` is over (the **end** of the chosen time, not its start; the rule as it is now: [ARCHITECTURE 7.3](../ARCHITECTURE.md#73-times-for-delivery-and-pickup)), what to make ("2 × The Evening Box"), number and name, "Pickup" with the name of the branch or the emirate, total, status with the words of `wordFor` (P3B-05). Below 700 px a block.
3. **Search** by `?q=` (`readSearch`; since P5C in one column for all of it, [ARCHITECTURE 9](../ARCHITECTURE.md#9-languages-numbers-dates)): only digits → a phone, `contains` on the digits as typed and on their stored form, up to 6 digits the number as well; otherwise name and email with `contains`, not case-sensitive. At most 50, in the order of the list.
4. **New orders:** the `Refresh` part of Phase 2 with 15 seconds. No extra address, no socket. The scroll position stays by itself. New since the last look: a line at the start side that disappears after 10 s, `aria-live` "Order 481043".
5. **Sound:** switch, remembered per device. One short tone made with Web Audio when an order has the status `NEW` that did not have it at the last look: compare the ids. A card order therefore rings when it is paid. Browsers want one tap first: the switch is that tap and plays the tone once.

**Edge cases:** 300 new orders · midnight ("today" changes) · the tab was asleep for an hour (one tone, not twenty) · search for "0501234567", "٠٥٠", "omar", "481042", "عمر".
**Commit:** `P4B-01 order desk (FR-AOR-01, 05)`

### P4B-02 · Order desk: one order

In the preview: `orders&pane=open`. **Files:** `orders/[number]/page.tsx`, `components/admin/orders/{details,change-status,history}.tsx`, `server/actions/admin/orders.ts`

1. The page shows list and details side by side from 1280 px. Below that the list is hidden and an arrow leads back to it. Same parts, no second route.
2. Order of the blocks as in PAGES: **need first**. Next step as one large button with the words `admin.next.*`, chosen by the status it leads to: "Send out" or "Mark as ready", "Mark as delivered" or "Mark as picked up".
3. Name in chocolate large, `dir="auto"`, body font like every word of the admin ([DESIGN](../DESIGN.md)), so that it can be copied letter by letter. Card text the same, `admin.one.blankCard` when empty.
4. Map link (`mapLink`, P2B-04) with emirate, area and line, `rel="noreferrer"`, new tab. A pickup shows "Pickup" and the name of its branch instead, large, and its address without a link. `admin.one.pickup` still says "at the branch" and gets the name. Phone `tel:`, WhatsApp `https://wa.me/<digits>`.
5. **Change status:** all statuses except "Waiting for payment" and the present one, note, new time when `effectsOf` asks for it. "Tell the customer" (built with P4C-02) only for changes that have a message (on the way or ready, delivered or picked up, cancelled, a new time), always ticked at first. An order that waits for payment: `closePayments` first ([ARCHITECTURE 11](../ARCHITECTURE.md#11-payments)). `STATUS_CHANGED` shows who and when, and the new state.
6. After the change the action sends the messages of 4C with `after()` (until then nothing).
7. **Mark as given back** (owner), **one button per payment** that the query of [7.8](../ARCHITECTURE.md#78-a-payment-arrives) finds, with its amount: the action takes the id of the payment. The payment becomes `REFUNDED`, the order only if it is cancelled. Event of the type `PAYMENT`. Real money moves in the gateway's own page until Phase 7.
8. **Note for the team:** an event `NOTE`, at most 500 characters. Never in any query of the shop.

**Tests:** staff may do all of this except "given back" · two people press "Start preparing" at once · **an order paid twice, one payment given back: "Paid by card. Nothing to collect." stays** · note does not appear on the order page.
**Commit:** `P4B-02 one order (FR-AOR-02 to 04, 07, 08, 11)`

### P4B-03 · Edit the details

`editDetails` as in the [contracts](../ARCHITECTURE.md#contracts): address, contact, recipient, time. A pickup has no address and no recipient to edit, but its branch can be changed, for example when one closes for good. A delivery does not become a pickup: with a `branchId` for a delivery, or an address for a pickup, the answer is `VALIDATION`. Compares `updatedAt`. Times by `teamMayChoose`: everything whose end is still ahead; too soon, full and closed are a hint. **The team may go below the 24 hours**, for example after a call. The time moved: `dueFrom`, `dueUntil`, `windowId`, `timeChangedAt`, event `EDIT`, message to the customer (ticked). Only while the order is not finished.
**Edge cases:** the order was delivered meanwhile · emirate that is closed (allowed for the team) · moved to the past (refused) · only the phone changed (no message) · a pickup moved into a time that is full with deliveries (allowed without a hint).
**Commit:** `P4B-03 edit the details (FR-AOR-09, FR-ORD-08)`

### P4B-04 · Slip and preparation list

1. **Slip** `/admin/orders/[number]?print=1`: A6 to A4, black on white. No prices when someone else receives it. If they pay: `admin.one.collect` and the amount. A pickup: `admin.one.pickup` with the name of the branch in large letters where the address would be: the kitchen has to know where the box goes.
2. **Preparation list** `/admin/orders/prepare?day=`: orders `NEW` and `PREPARING` due that day, deliveries and pickups, number per item, then all names in chocolate with order number, then the cards. Prints without cutting a row.

**Commit:** `P4B-04 slip and preparation list (FR-AOR-06, 10)`

### P4B-05 · Clients

**Read:** [PAGES 4.5](../PAGES.md#45-clients--adminclients--owner). In the preview: `clients`. Owner only. List by last order with **one** SQL statement (join and group, not one query per client), 50 per page, search as in P4B-01. Spent = totals of all orders except `CANCELLED` and `AWAITING_PAYMENT`. An open cash order counts. Deleted accounts are left out. One client: contact, orders, codes, "Give a code" (active codes they do not have yet).
**Tests:** numbers with cancelled and unpaid orders · guest who later signs in is one client · staff get 404.
**Commit:** `P4B-05 clients (FR-ACL-01 to 03)`

---

## 4C Messages

### P4C-01 · The emails

**Read:** [PAGES 5](../PAGES.md#5-emails-and-notifications), [DESIGN, Emails](../DESIGN.md#emails). **Files:** `server/notifications/{layout,messages}.ts`

1. `orderMail(message, order, { shop, locale, now })` and `passwordMail` give `{ subject, html, text }`. Texts by `createTranslator` of next-intl, which works without a page.
2. One layout: a table of 560 px, `dir` and `lang` set, styles inline, system fonts, one button that is a link with padding. The tag `html` escapes **every** value. "AED" instead of the symbol, numbers in Arabic wrapped in `<bdi>`.
3. The order inside: lines, extras, texts, amounts, address, time. No picture is needed to understand it, none is loaded from outside.
4. `npm run mails` writes all messages in both languages to `shots/mails/`. It is the test `tests/unit/mails.test.ts`, so every check looks at the same letters. Look at them narrow and wide.
5. Ten messages: received, on the way, **ready for pickup**, delivered, **picked up**, cancelled, time changed · new order for the team, invitation, password. "Received" and "time changed" have their own sentence for a pickup (`textPickup`) and show name and address of the chosen branch with the map link. `email.ready.text` names the branch.

**Tests:** each message in both languages contains number, time and link · a name with `<b>` is shown as text · no amount in the subject except for the team.
**Commit:** `P4C-01 emails in both languages (FR-NTF-01)`

### P4C-02 · Sending, results, "Send again"

**File:** `server/notifications/send.ts`

1. `tellAbout(orderId, what)` decides by the table in [ARCHITECTURE 12](../ARCHITECTURE.md#12-notifications) who is told, sends email and push. **Every email** writes one event `NOTIFICATION` with `message` = its key (`received`, `way`, `ready`, `delivered`, `pickedUp`, `cancelled`, `time`, `team`) and `failed`. The history shows the subject belonging to the key. Push writes no event, its errors go to the log. Language: `Customer.locale` with a login, otherwise the order's. Called through `tellLater`: with `after()` where somebody waits for an answer, at once in the timer, which never waits for a mail server. It never throws.
2. nodemailer with `pool: true`, at most 5 connections, and one `AbortSignal.timeout` of 10 s for each mail. The separate timeouts of nodemailer count every step anew, and none counts the waiting for a connection.
3. Call it at: order placed (cash), payment recorded, status changed, delivery edited, cancelled by the customer.
4. **Send again** on the order: the same message with today's data. Shown for a failed one as long as no later event with the same key succeeded, and for "We have your order" always.

**Tests:** mail server off: the order goes through, event `failed`, after "Send again" it is there · **the customer's email failed, the team's worked: the failure still shows** · nobody is told twice when a payment is reported twice · expired card order: no message.
**Commit:** `P4C-02 sending and results (FR-NTF-04, NFR-REL-02)`

### P4C-03 · Browser notifications for customers and team

**Files:** `public/sw.js`, `server/notifications/push.ts`, `services/devices.ts`, `components/shop/order/notify.tsx`, `components/admin/orders/notify.tsx`

1. Keys once with `npx web-push generate-vapid-keys`, written straight into `.env`. Without keys the buttons do not exist.
2. **`sw.js`** only shows notifications and opens the address inside them (only our own origin). **It does not cache anything:** a shop with old prices is worse than one that needs the internet. In `proxy.ts` add `worker-src 'self'`.
3. **Customer:** "Tell me when it leaves", for a pickup "Tell me when it is ready", asks for permission **after** the tap. Always saved with this order, for guests and customers alike. Then "On the way" or "Ready for you", "Delivered" or "Picked up", "Cancelled", "New time". The team also hears when a customer has cancelled.
4. **Team:** "Notify this device" at the top of the orders. Only for active team accounts. New order: number, time, no amount and no name.
5. **iPhone:** without `Notification` on iPhone or iPad show `order.notify.iphone`. Denied: `order.notify.denied`.
6. Saving a device: the endpoint must be `https` at one of the services in `rules/devices.ts`, keys of the right length, at most 10 devices for one order or person. A team device: delete the old row of the same endpoint without an order first ([ARCHITECTURE 6](../ARCHITECTURE.md#6-data-model)). Answers 404 and 410 remove it.
7. Signing out of the admin removes the device of that person.

**Edge cases:** two orders on one device · permission withdrawn in the browser · same device for team and customer · somebody switched off keeps the app open (no more messages).
**Commit:** `P4C-03 notifications (FR-NTF-02, 03, 05)`

---

## End of the phase

### P4-01 · Loops 1 to 3, the clock

[UX-LOOPS](../design/UX-LOOPS.md) for welcome, account, order desk, clients, emails. Walk the order desk *as the kitchen with full hands* on a phone. The clock: returning customer under 30 seconds, guest under 90, twice each on a phone. The frame of the admin is scored once more, now that orders and clients can be searched: 34 of 40 or more.

### P4-02 · Phase review, security review, gate 4, hand over

Reviewer (up to two rounds), `/security-review`, gate, `git tag phase-4`, `HANDOFF.md`. Stop.

---

## Edge cases

| Situation | Expected | Proof |
|---|---|---|
| The same person as guest, with Google and with Apple's hidden address | Two clients: the hidden address is another email. Say so in the owner's guide | By hand once Apple works (P7), the guide is P6-08 |
| Session ends while the checkout is open | The order goes through as a guest order with the typed data | Test |
| Signed in as team member and ordering in the shop | Works like a guest, the team account does not become a client | Test |
| Account switched off or role changed while the admin is open | The next click counts | P2C-01 |
| Two people work on the same order | The second is told who was faster | P4B-02 |
| Customer opens the link of a guest order after signing in | Works, the link is the key | Browser test |
| Mail server slow (30 s) | Nobody waits, event `failed` after 10 s | P4C-02 |
| Email address does not exist | The mail server accepts it, the shop does not know. "Send again" and the phone number are there | Owner's guide (P6-08) |
| Arabic order, English team | Customer gets Arabic, team gets its language, names stay as typed | Test |
| Customer chose English in the account and orders on the Arabic page | Emails in English, as they chose | Test |

## Security

| Threat | Protection | Proof |
|---|---|---|
| Taking over an account through an unverified email | Linking only with verified email | P4A-01 |
| Being sent to a foreign page after signing in | `safeNext` | P4A-03 |
| Seeing foreign orders, codes, details | Every query filters by the customer in the session | P4A-04 |
| Demonstration sign-in in production | `env.ts` stops the start, the endpoint does not exist | P4A-01 |
| HTML in emails | `escapeHtml` on every value | P4C-01 |
| Header injection in subject or address | nodemailer encodes, zod refuses line breaks | Test |
| Private things on a locked screen | No amount, no address in notifications | P4C-03 |
| The server is made to call internal addresses through a push address | Only `https` at the services of the known browsers (`rules/devices.ts`), answers are not shown | Test |
| Staff reading clients or sales | Owner only, 404 | P2C-02 |

## Ready for many

Order desk: at most five queries per view, all with an index: `(status, dueFrom)`, `(placedAt)`. Search reads names with `contains`: fast up to some ten thousand orders. Measure in P6-01 and only then think about `pg_trgm`. One team device asks every 15 seconds, that is nothing.

## Gate 4

One full day with the client: a guest orders on a phone, the owner's computer reports it, "staff" prepare and send it out from a phone, the customer gets the email, the order is delivered. A second one is picked up at the branch: "Mark as ready" tells the customer. The guest signs in with the same email and finds the order. Staff cannot open clients or settings.

**What a phone cannot show yet:** Google sign-in and notifications need HTTPS, except on this PC itself. At this gate the notifications are shown on the computer. Google cannot be shown before its keys are there, until then the sample customer signs in. Since P5-00 the copy of `npm run phone` has HTTPS, so notifications can be tried on a phone too.

**Approved by the client on 2026-12-30, not tested by hand.** Every automated test is green and the reviewer did both rounds. The day above is still to be done by the client.

## Traps

- The redirect address at Google must match to the letter, including `http` and the port.
- `after()` has no access to cookies. Read the user before.
- Never ask the browser which notifications it shows (`getNotifications`) while one is on its way: Chrome forgets that one. A test lost one in ten like this.
- A service worker stays in the browser. When testing, remove it in the developer tools between tries.
- `Notification.requestPermission` must be called directly in the tap, not after an `await`.
- Sound does not play before the first tap on the page.
- React escapes HTML in pages. **In emails nobody does it for you.**
