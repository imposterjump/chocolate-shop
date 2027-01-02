# Phase 3: Ordering

**Goal:** the whole way from the cart to the order page, correct even when many people order at the same second.
**Afterwards one can see:** a guest fills the cart, chooses delivery or pickup, answers four questions, pays in cash or on the demonstration card page, and follows the order. The owner manages codes and settings.
**Read first:** [ARCHITECTURE 7](../ARCHITECTURE.md#7-core-algorithms) **completely, twice**, [11](../ARCHITECTURE.md#11-payments), [14](../ARCHITECTURE.md#14-background-work), [15](../ARCHITECTURE.md#15-security), [20](../ARCHITECTURE.md#20-testing). [PAGES 3.4 to 3.8](../PAGES.md#34-cart--cart), [4.7, 4.8](../PAGES.md#47-discount-codes--admincodes--owner). All business rules.
**The questions before it** were answered on 2026-12-29: several branches with one stock and the same times, 24 hours for a pickup too, a code reduces chocolates and extras but not the delivery, customers cancel until preparation starts, gifts may be paid in cash by the person who receives them.
**Order:** 3A completely, then 3B, 3C, then the end of the phase.

> **This is the phase where simple never means less careful.** Money, stock and payment always get two rounds of review.

**Contents:** [3A Engine](#3a-engine) · [3B Customer](#3b-customer) · [3C Owner](#3c-owner) · [End of the phase](#end-of-the-phase) · [Edge cases](#edge-cases) · [Security](#security) · [Ready for many](#ready-for-many) · [Gate 3](#gate-3) · [Traps](#traps)

---

## 3A Engine

No screens. Everything is proved by integration tests against the real PostgreSQL. Build helpers for tests once, in `tests/integration/shop.ts`: `givenShop()` (settings, times, extras), `givenItem({ stock, priceFils })`, `givenCode()`, `orderInput({...})`, `atOnce(n, fn)` (`Promise.allSettled`). Every test creates its own data and passes `now`.

### P3A-00 · Several branches

The client wants several branches (2026-12-29), planned was one. **Read:** `BR-31`, [ARCHITECTURE 6](../ARCHITECTURE.md#6-data-model).

1. Table `Branch`: name and address in both languages, `isActive`, `position`. `Order.branchId` takes the place of `isPickup`, set means pickup. The two rules of the database about pickups follow it. `offersPickup` and the two addresses leave `StoreSettings`.
2. `getBranches` (only the active ones) in `queries/settings.ts`. `getTimes` offers a pickup as soon as there is one.
3. The samples get three invented branches, one in each emirate where we deliver.
4. "About us" lists all of them, home and item page say "at a branch".

**Tests:** no branch, one active, all switched off · a branch with an order cannot be deleted · a pickup has no fee, a delivery needs its address, as before · "About us" with three branches and with none.
**Commit:** `P3A-00 several branches (BR-31)`

### P3A-01 · Quote

**File:** `services/quote.ts` · **Read:** [ARCHITECTURE 7.2](../ARCHITECTURE.md#72-quote)

1. The items of the cart and all extras. One function, `quoteLine`, decides what can be bought. The order asks `quoteCart` itself ([ARCHITECTURE 7.4](../ARCHITECTURE.md#74-placing-an-order), step 3), so there is no second place that decides.
2. `quoteCart(db, lines, ctx)` returns a `Quote`. It never throws because of a cart. Unknown ids are left out.
3. The code: `loadCode(db, text, { customerId, phone, email })` = `cleanCode`, look it up, count its uses and those of this customer or phone (orders with this `discountCodeId` that are not cancelled), assigned or not. Then `checkCode`. `loadCode` does all of this and gives either the reason or the code that counts. `placeOrder` uses the same function again after locking the row. A failing code gives `code: { code, failure }` and **no discount**, the quote stays valid.
4. Then `calculateTotals` with the settings, **for a pickup with a fee of 0** (`BR-31`). `vatRateBps` is 0 without a tax number. `feeIfDeliveredFils` says what a delivery would cost, for the first question of the checkout.
5. **Action `getQuote`** (`server/actions/cart.ts`, `shopAction`): zod: at most 30 lines, quantity 1 to 50, lengths from `lib/limits.ts`. The name in chocolate gets its own `.max()`, about 200, before `plaqueText` cleans it: that counts what one sees, not what was sent. The lines come from `localStorage` and can hold anything: use `.catch` per line so that one broken line does not lose the others.

**Tests:** the worked examples again through the database · T14's first half: two lines of the same item share the stock in the order of the cart: 1 left, two lines of 1 → the first is fine, the second is sold out · the same cart as a delivery and as a pickup · less in stock, sold out, hidden, removed, extra switched off · changed price reported once · name on an item without plaque is dropped · shop paused · unknown code, own code, code of somebody else.
**Commit:** `P3A-01 quote (FR-CRT-05, 06, BR-13)`

### P3A-02 · Place an order

**File:** `services/orders.ts` · **Read:** [ARCHITECTURE 7.4](../ARCHITECTURE.md#74-placing-an-order), steps 1 to 9. **Follow the steps in their order.**

1. Check input with zod in the action, business rules in the service. `token`: 16 random bytes as base64url. `number` comes from the database.
2. Split the service by responsibility, each part a plain function in the same file or beside it: `findByKey`, `checkOrder` (paused, emirate or pickup, time, mobile, open cash orders, then what the quote says), `takePlace`, `takeStock`, `findOrCreateGuest` or `keepMobile`, `takeCode`, `writeOrder`. `placeOrder` reads like the numbered list in ARCHITECTURE.
3. `takeStock(tx, needs)` and `giveBackStock(tx, needs)` live in `services/stock.ts`, sorted by id. Everybody uses these two.
4. Errors: `OUT_OF_STOCK` with `name` (in the language of the order) and `count`; `AREA_CLOSED` with the emirate; `PRICE_CHANGED` with `totalFils`; `SLOT_TOO_SOON` with `hours`.
5. **The 24 hours** (`BR-11`): `checkTime` on the list of the chosen way, with `ctx.now`. Never trust that the browser only offered what is allowed. `dueFrom` and `dueUntil` are the two moments of that list, so that the order page says the same time as the checkout.
6. **A pickup** (`to: { branchId }`): `branchId`, no address, no recipient, no fee. An unknown or closed branch is `PICKUP_CLOSED`. The time is not locked and not counted, because pickups have no limit. Everything else is the same code.
7. `locale` is the language of the page. The first `OrderEvent`: type `STATUS`, by `CUSTOMER`, from nothing to the first status.

**Tests:** cash order from beginning to end with all columns compared, once as a delivery and once as a pickup · order numbers do not count up, and one that is taken is drawn again (`BR-23`) · card order: `AWAITING_PAYMENT`, expires in 30 minutes, stock taken · **T3** total changed in the browser · **T10** second item sold out: nothing changed at all, also no customer · **T14** same item twice · **T15** a time in 23 hours and 59 minutes, for a delivery and for a pickup, and with other hours in the settings · **T16** pickup with one item and with ten, at a branch that was closed meanwhile, and at one that does not exist · paused, closed emirate, closed day, time full, time of yesterday · foreign mobile with and without recipient, and for a pickup · the fourth open cash order · a guest whose email has a login: the login's name stays · code used up, not mine, minimum not reached · an old order keeps its price after the item was changed (`BR-16`) · **two orders with the same new email at once: two orders, one customer**.
**Commit:** `P3A-02 place an order (BR-08, 11, 14, 16, 23, 25 to 27, 31)`

### P3A-03 · Many at the same moment

**File:** `tests/integration/many.test.ts`. Real parallel calls, each with its own connection from the pool.

| Test | Setup | Expected |
|---|---|---|
| **T1** | 50 buyers, 10 in stock, all of them pickups (deliveries of one time already wait for each other there) | exactly 10 orders, 40 × `OUT_OF_STOCK`, stock 0 |
| **T2** | the same key 5 times | one order, everybody gets it, and exactly one answer says that it is new (`isOld: false`): that one sends the emails |
| **T5** | a code with one use left, 10 buyers, **each with another chocolate** (otherwise they already wait for each other at its stock, and the lock of the code is never needed) | one order with the discount, 9 × `CODE_LIMIT` |
| **T6** | a time with 1 place, 5 deliveries and 3 pickups | one delivery, 4 × `SLOT_FULL`, all 3 pickups |
| **T11** | the same key twice, 1 in stock, code with one use | one order, both answers show it |
| Crossed | 40 orders of the same two items for the same time, half of them in the opposite order, **half of them pickups** | no deadlock (`40P01`), stock fits. This is the test for "every lock is `FOR NO KEY UPDATE`" in [7.4](../ARCHITECTURE.md#74-placing-an-order): change the one of the time (`places.ts`) to `FOR UPDATE` once and see it turn red |
| Mixed | 100 orders, cancellations, stock edits **and `saveItem` on the same items** at random, fixed seed | at the end: stock = start + edits + given back − ordered, for every item |

Run the file 20 times in a row. If one run fails, there is a mistake, not bad luck. Prisma turns a refused unique index into `P2002` and a deadlock into `P2034`: only the first is expected here, for the key and, very rarely, for a number that was drawn twice.
**Commit:** `P3A-03 fifty buyers, ten boxes (NFR-SCL-02, NFR-REL-01)`

### P3A-04 · Change a status, cancel

**File:** `services/status.ts` · **Read:** [ARCHITECTURE 7.5](../ARCHITECTURE.md#75-changing-a-status)

`changeStatus` does what `effectsOf` says, `cancelByCustomer` is a thin wrapper. Lock order: order, time, items, code. `isTimeOver` is `dueUntil <= now`, a new time is checked with `teamMayChoose`.
**Tests:** every pair of the table in P2A-03 that has an effect · **T4** cancel twice at once · cancel while the team starts preparing: one of the two wins; the team is told `STATUS_CHANGED`, the customer `TOO_LATE`, never the name of a team member · bring back with and without stock, with a full time, with a used-up code (`told`) · a pickup through all its statuses, and brought back without counting for the time · `DELIVERED` and back for a cash order · to `AWAITING_PAYMENT` is refused · without `when` where a new time is needed: `VALIDATION`.
**Commit:** `P3A-04 statuses and cancelling (BR-09, 10, 15, 29)`

### P3A-05 · Payment and the minute timer

**Files:** `server/payments/{provider,demo}.ts`, `services/payments.ts`, `server/timer.ts` (started by `start.ts`), `app/api/payments/webhook/route.ts` · **Read:** [ARCHITECTURE 7.8](../ARCHITECTURE.md#78-a-payment-arrives), 11, 14

1. The interface as written there. `demo.start` returns `/<locale>/checkout/pay/<token>` and a random `ref`. `close` answers `CLOSED`. `readWebhook` answers `null`: the demonstration has no webhook, its page calls an action.
2. `startPayment(db, token, now)`: only while the order waits and the time is not over. One `Payment` row per attempt.
3. `recordPayment` with the table of 7.8. **It is the only code that sets `paymentStatus: 'PAID'` for a card.**
4. **`closePayments`**, and who calls it: the table in [ARCHITECTURE 11](../ARCHITECTURE.md#11-payments). Then `switchToCash`, and `changeOrder(db, token, now)`: unknown or cancelled → `FREE`. Waiting → `closePayments`, then `changeStatus` to `CANCELLED` by `CUSTOMER` (**not `SYSTEM`**: 7.8 brings back what the system cancelled) → `FREE`, without a message. Everything else, also paid in this moment → `ORDERED`.
5. **Timer:** one `setTimeout` that starts itself again 60 s after the end of a run. Jobs, each in its own `try`:
   - `expireUnpaidOrders(db, now)` as in [ARCHITECTURE 14](../ARCHITECTURE.md#14-background-work), at most 100 per run,
   - photos without an item older than 24 hours, except keys in `OrderItem.imageKey`. A tab that was open longer can still bring one back (P2-01): saving then has to say which photo is gone, and keep the others,
   - rows of `RateLimitBucket` and `rateLimit` that are over,
   - push devices 30 days after their order was finished.
   Not started in tests, scripts and while building.
6. `expireUnpaidOrders(db, now, orderId)` lets go of one order only, for whoever reads it before the timer comes (P3B-05).
7. Webhook address: 404 while the provider is `demo`.

**Tests: T12, every row of 7.8** · payment and expiry at the same moment, 20 times · amount different from the order: order not paid, payment `PAID` with what arrived, `REFUND_NEEDED` · **late and sold out: the payment is still stored as `PAID` after the transaction** · "Change order", then the old payment arrives: not brought back, `REFUND_NEEDED` · switched to cash, delivered, then the card payment arrives: `REFUND_NEEDED` · paid twice, one given back: the order stays paid · after each of these the query of [7.8](../ARCHITECTURE.md#78-a-payment-arrives) finds exactly the money to give back · one broken order does not stop the others · clean-up leaves the photo of an old order.
**Commit:** `P3A-05 payment and timer (FR-PAY-03, 04)`

### P3A-06 · Limits against misuse

**File:** `services/limits.ts`: `takeOne(db, key, max, seconds, now)` with one statement: `INSERT … ON CONFLICT (key) DO UPDATE SET count = CASE WHEN "RateLimitBucket"."resetAt" < $now THEN 1 ELSE "RateLimitBucket".count + 1 END, … RETURNING count` (the table name is needed, `count` alone is ambiguous). Constants in `lib/limits.ts`. Only this table is a hundred times higher when `APP_ENV` is `local`. The actions call `mayTry(db, what, who, now)`, and `addressOfVisitor()` in `server/address.ts` for the address:

| What | Key | In 10 minutes |
|---|---|--:|
| Place an order | `order` with the phone, and with the email | 5 |
| Place an order | `orderAddress` | 60 |
| Try a code: counts only answers `CODE_UNKNOWN`, not every quote. Each one is counted first and given back when the code exists, otherwise everything that comes at once slips through. Afterwards a right code is not told from a wrong one either: the quote comes without it, and `RATE_LIMITED` stands at the code | `codeAddress` | 100 |
| Find an order | `findAddress`, `find` with the email | 60, 10 |
| Demonstration payment | `pay` with the token | 20 |

Who it is is hashed in the key (HMAC with SHA-256 and the app's secret): the table holds no personal data. Wired here: the codes. The others with their pages: P3B-03, P3B-04, P3B-06. The address comes from the last value of `X-Forwarded-For`, see [ARCHITECTURE 15](../ARCHITECTURE.md#15-security). Answer: `RATE_LIMITED`.
**Tests:** the limit, one above, after the time · 30 calls at once count 30.
**Commit:** `P3A-06 limits (NFR-SEC-03)`

### P3A-07 · Sample orders and first load test

1. The seed adds about 40 orders of the last 30 days **through `placeOrder` and `changeStatus`** with a changed `now`, from a fixed seed: one due today, one late, one with a changed time, one cancelled, one paid and cancelled (to give back), two pickups, one of them ready. The 24 hours count here too: an order that is due today is placed with the `now` of yesterday. Stock is set back to the values of the sample data afterwards.
2. `scripts/load.mjs` (`npm run test:load`, the finished build has to run): 200 people who each ask for a page every 2 to 6 seconds, at a moment of their own, for 60 s on home and item page. Then the same again while `scripts/load-orders.ts` calls `placeOrder` 200 times within 60 s on the same database. Server Actions have no address that a load tool could call, and it is the database that has to cope. Report 50%, 95%, 99% and errors. A round before them sends 200 without any pause, only to know how much is possible. *Planned was autocannon. It sends 50 pages a second as one heap in the same moment, which nobody does, and measured how long a heap takes.*
3. **Target:** 95% under 500 ms, no error except `OUT_OF_STOCK`. The PC is server and visitor at the same time, so write down its load too. Not reached: look at the query log before changing anything.

**Commit:** `P3A-07 sample orders, first load test (NFR-PRF-02)`

---

## 3B Customer

### P3B-01 · Cart

**Read:** [PAGES 3.4](../PAGES.md#34-cart--cart), [DESIGN, Cart](../DESIGN.md#cart). In the preview: `cart`, `cl`, `ln`, with `&full=1` and `&pane=empty`. **Files:** `lib/cart.ts`, `components/shop/cart/{cart,line,use-cart}.tsx`, `app/[locale]/(shop)/cart/page.tsx`

1. **`lib/cart.ts`**: `localStorage` key `cart`: `{ v: 1, at, lines, last: { slug, photo, ground, hasPlaque }, ordered?: token, taken?: lines }`. `ordered` = the order placed from this cart, `taken` = its lines ([7.4](../ARCHITECTURE.md#74-placing-an-order), steps 7 to 9). Pure functions `addLine` (same item, name, extras and texts → quantity adds up), `setQuantity`, `removeLine`, `replaceLine`, `openCart` (unknown shape or older than 30 days → empty). Reading is in `try`: private windows can refuse. `useSyncExternalStore` with the `storage` event, so that two tabs agree.
2. **Ids** for lines and order keys from `crypto.getRandomValues`.
3. **The page:** the server renders the frame, the lines appear in the browser. No flash of "Your cart is empty": show row shapes until the first read.
4. **Rows first:** each change shows at once, `getQuote` follows 250 ms after the last change; an older answer that arrives late is ignored (count the requests). While waiting the total keeps its place, slightly muted, `aria-busy`.
5. **Remove** keeps the row's height: `cart.removed` and "Undo". Focus goes to "Undo".
6. **Problems on the line** as in the table of PAGES, with their one button. `Checkout` with an open problem: `cart.problem.first`, scroll, focus.
7. **Add to cart** on the item page: ring, then `router.push('/cart')`. `?line=<id>` fills the item page, `replaceLine`, back.
8. The arrow in the header ("Close" until [P5C-02](5c-first-feedback.md#p5c-02--header-arrow-bag-sign-in)) and Escape go back in history if the visitor came from the shop, otherwise to all chocolates.
9. Header: the number of items from the same store. After ordering, signing in or adding: cookie `entry`.

**Measured:** four rows without scrolling at 390 × 664, six at 1440 × 900. Put both into `test:layout`.
**Edge cases:** 30 lines · name of 60 characters with three extras · all lines removed one after the other · two tabs · storage full or forbidden (works until the tab is closed, no error) · price changed since adding · language changed with an open cart · no answer from the server (`cart.offline`, rows stay).
**Tests:** unit for `lib/cart.ts`, browser for adding, changing, removing, undoing, both languages.
**Commit:** `P3B-01 cart (FR-CRT-01 to 09)`

### P3B-02 · Checkout: delivery or pickup, and the four questions

**Read:** [PAGES 3.5](../PAGES.md#35-checkout--checkout), [DESIGN, Fields](../DESIGN.md#fields), [Choice cells](../DESIGN.md#choice-cells). In the preview: `checkout` with `&gift=1`. **Files:** `app/[locale]/(checkout)/checkout/page.tsx`, `components/shop/checkout/{form,way,when,where,who,how,look}.tsx`, `components/ui/calendar.tsx`

**The frame:** checkout and card page show only the way back, the name of the shop and a short footer (Refunds, Privacy, Terms). So they stand in a group of their own without a layout, `(checkout)`, and each of the two pages brings its frame: `<Header back={{ href, text }} />` (exists since P1-06), `main`, and `<Footer isShort />` (built here).

1. One `<form>`, one state object, stored in `sessionStorage` after each change (key `checkout`). **Never** name, phone or address in the address bar or in a log.
2. **Delivery or pickup** (`FR-CHK-16`): `Options` with `cells`, the price of each at its end (`feeIfDeliveredFils`, "Free"). Only when `getTimes` has a `pickup`. Delivery is preselected. The change asks for a new quote. **The cart asks as a pickup too** when somebody comes back to it from here, so that it shows no delivery fee (`FR-CRT-04`, `05`). All fields stay in the state, also those that are not shown now.
3. **When:** first the sentence `common.when.ahead`, for a pickup `common.when.aheadPickup`. Then "The earliest time" with `whenText`, preselected. "Choose a day and time" opens the days: the first five of the list, "Another date" → calendar dialog: one month, week from Monday, 44 px cells, arrow keys, previous and next month, only days of the list can be chosen. **Days on which every time begins too soon are left out**, so the list starts with tomorrow. The state is `When | null`, `null` = the earliest time. What is sent is always the day and the time that stand on the page, never "the earliest": the customer gets what they read.
4. **Where:** cells for active emirates (one emirate: just its name), area, line. "Add a note for the driver" opens a field. **For a pickup** no field: the active branches as options with name, address and "Open the map" in the language of the page, `checkout.where.bring`. None is preselected, because the wrong branch costs a trip: without a choice "Place order" leads there. Only one branch: it is shown and taken.
5. **Who:** name, mobile, email. The phone fields begin empty, not with "+971" as in the preview: browsers only fill in empty fields. "Someone else will receive it" → recipient's name and UAE mobile, card is preselected. The buyer's mobile may be foreign then, and for a pickup, which has no recipient.
6. **How:** cash (`checkout.how.cash`, for a pickup `cashPickup`), card. In production with the demonstration provider: only cash, and the block says it as a sentence.
7. **Last look** on phones: `<details>` with small photos, "2 items", "Show". On wide screens many lines scroll inside "Your order", the total and "Place order" stay in sight.
8. zod schema `Details` in `lib/order-schema.ts`, used by the form **and** the action. A pickup needs neither address nor recipient. Messages from `checkout.missing.*`.
9. Errors appear after pressing "Place order", and per field after leaving it once it was wrong. Never while typing the first time. Enter goes to the next field and never sends the form.

**Edge cases:** all of PAGES 3.5 · delivery, pickup and back with everything typed · a chosen time that is not possible the other way (the earliest one is selected) · the page was open for hours and the chosen time is too soon by now · the browser fills in `+971 50 123 4567` or an address with a line break · somebody comes back from another address and the browser puts back fields we do not know of · Arabic name in the English page · going to the cart and back · reload in the middle.
**Commit:** `P3B-02 checkout, delivery or pickup (FR-CHK-01 to 06, 16)`

### P3B-03 · Checkout: code, amounts, placing the order

**Files:** `components/shop/checkout/{code,sums}.tsx`, `server/actions/checkout.ts`

1. **Code:** link → field with `maxLength` 40, as the action takes no more → "Apply" → `getQuote` with the code. Failure: the text of the error code under the field, with `<min>` and `<missing>` as `Price`. Success: row "Discount" with "Remove". Kept in `sessionStorage`.
2. **Amounts** from the quote, never calculated in the browser. With a total of 0 there is nothing to pay and no question about it.
3. **Place order:** button busy, the key as in [7.4, step 1](../ARCHITECTURE.md#74-placing-an-order), `timeSeen` with the two moments of the chosen time as they stand on the page. The action in this order: zod, `findByKey`, limits (an order with a code counts as a try of `codeAddress` too, given back unless the answer is `CODE_UNKNOWN`, otherwise codes could be tried here), `placeOrder`, for card `startPayment` (**the gateway does not answer: caught and logged, `next` is the order page with "Finish paying"**, because the order exists), `after()` for the messages of Phase 4 (until then nothing), cookies `last_order` and `entry`, then `return ok({ token, next, isOld })`. **No `redirect`:** the browser first writes `ordered` into the cart and drops the key. Then `location.assign(next)`: the page of a gateway is on another site, and one way for both is enough. The button stays busy until the page is gone.
   **On opening** (and on `pageshow` with `persisted`): step 9 of 7.4.
   **What the schema has to stop, because the service trusts it** (review of P3A-02): `lines` is `CartLines`, nothing weaker, minus three boxes would count · `email` trimmed and in lower case, otherwise one person is two customers · both phones through `readPhone` · an empty `code` is none · every text through `text()` with its maximum, name, area and address with at least one character · `key` as `newKey` makes it, and never in a log, whoever has it gets the token of the order · `to` is one of the two shapes, never both, the emirate one of our seven · `timeSeen` two dates · `customerId` and `now` never come from the browser · no card in production while the provider is the demonstration.
4. **Answers:**

   | Code | On the page |
   |---|---|
   | `PRICE_CHANGED` | `checkout.changed`, the button says `checkout.placeFor` |
   | `OUT_OF_STOCK`, `NOT_AVAILABLE` | Last look opens at the line with "Take 2" or "Continue without it" |
   | `SLOT_FULL`, `SLOT_UNAVAILABLE`, `SLOT_TOO_SOON` | The times again from the server, the next possible one selected, the reason above them, focus there. The same when a chosen time is gone after a reload: the first press leads there and orders nothing |
   | `PICKUP_CLOSED` | The branches again from the server. Others are left: its text above them, nothing chosen, focus there. None is left: its text in the place of the first question, delivery is selected, focus on the text. The first press after that orders nothing if the customer has not seen it yet |
   | `AREA_CLOSED`, `TOO_MANY_OPEN_ORDERS` | At their question |
   | `CODE_*` | At the code, which is removed, with the new total |
   | `ORDERS_PAUSED` | The page's paused state |
   | `RATE_LIMITED`, `UNKNOWN` | Its text above the button, the same key again |
   | no answer | `checkout.noAnswer`, the same key again |

5. The cart is **not** emptied here. `checkout` in `sessionStorage` is cleared together with the cart, by the order page.

**Tests** in the browser: double click (one order) · answer blocked after the server has stored the order, then pressed again (one order) · price changed by the owner meanwhile · last box sold meanwhile · **the owner raises the hours ahead from 24 to 48 while the form is open: refused, the new earliest time is selected, nothing typed is lost** · the chosen branch closed meanwhile, with and without another one open · reload after typing everything.
**Commit:** `P3B-03 amounts, codes and placing the order (FR-CHK-07 to 15)`

### P3B-04 · Card page

**Read:** [PAGES 3.6](../PAGES.md#36-card--checkoutpaytoken). In the preview: `pay`. **Files:** `app/[locale]/(checkout)/checkout/pay/[token]/page.tsx`, `components/shop/pay.tsx`, `server/actions/payment.ts`

1. Four fields, filled in with the test values. Number: groups of four, only the two test numbers are accepted, checked **in the browser**. The fields have no `name`, `autocomplete="off"`, and stand outside any form that is sent.
2. "Pay" calls `finishDemoPayment(token, 'PAID' | 'FAILED')`, which only works with the `demo` provider and never in production.
3. "Change order" is a link to `/checkout`. Together with the Back button that is one way: the checkout calls `changeOrder` when it opens and finds `ordered` in the cart (P3B-03, step 3).
4. Waiting for an answer: ask the state every 3 s, at most 2 minutes, then show the order page.
5. The address holds a secret: `robots: { index: false }` and `referrer: 'no-referrer'`. A search engine only reads that if `robots.ts` lets it open the page, so take `checkout` and `orders` out of its list as soon as their pages say it themselves.

**Test:** the network panel shows no digit of the card (`NFR-SEC-02`): the browser test listens to all requests.
**Commit:** `P3B-04 demonstration card page (FR-PAY-02 to 06)`

### P3B-05 · Order page and receipt

**Read:** [PAGES 3.7](../PAGES.md#37-order--orderstoken). In the preview: `order` with `&pane=prep`. **Files:** `orders/[token]/page.tsx`, `components/shop/order/*`, `queries/orders.ts` (`getOrderByToken`)

1. Everything of the page from one query. The first item gives stage and ground. **An order whose time is over expires first:** `getOrderByToken` calls `expireUnpaidOrders(db, now, orderId)` when it still waits, otherwise the page would offer "Finish paying" for something that cannot be paid any more. Whatever reads an order in another way (P3B-04, P3B-06) does the same.
2. The state in words: `order.status.*`. For a pickup `OUT_FOR_DELIVERY` is `READY` and `DELIVERED` is `PICKED_UP`: `wordFor(status, isPickup)` in `lib/status.ts` is the only place that knows this, admin and emails use it later. First visit within 10 minutes of ordering: `order.thanks` with the first name.
3. `Refresh` every 30 s until it is delivered or cancelled.
4. **Empties the cart** (and `checkout`): when `ordered` in the cart is the token of this page and the order does not wait for payment any more.
5. **Cancel:** dialog, action `cancelOrder(token)`: `closePayments` if it waits for payment, then `cancelByCustomer`. `NOT_FOUND`: it is cancelled already, the page is read again. The team's push and emails come in Phase 4.
   `order.late` once `dueUntil` is over, not for a pickup that is ready. `order.paidTooLate`: cancelled by `SYSTEM` and a payment that is `PAID`. `order.cancelledPaid`: cancelled by a person and paid. `order.refunded`: given back.
6. Address, phone and email are shown completely: who has the link has ordered. For a pickup name and address of its branch with "Open the map", also when the branch was closed meanwhile. The page is not indexed and sends no referrer.
7. **Receipt** `?print=1`: own print styles, both modes black on white, `order.receipt.invoice` only with a tax number, and only for an order that is placed and not cancelled.

**Edge cases:** the whole table of PAGES 3.7 · **yesterday's order opened from the email while today's cart is full: the cart stays** · an item that was removed since (photo from `imageKey`) · a pickup on the page and on the receipt · 30 lines on the receipt (second page repeats the head) · opened in the other language (the page in that language, the texts of the order in both are stored).
**Commit:** `P3B-05 order page and receipt (FR-ORD-01 to 08)`

### P3B-06 · Find my order, running order on the home stage

1. `/track`: number (Latin or Arabic digits) and email. Both must fit: redirect to the order. Otherwise `order.find.none`, always the same text and about the same time, and `order.find.missing` for something that is no number or no email. Limits of P3A-06.
2. Home stage state 1: `getRunningOrder(token, now)` with the token from the cookie `last_order`: not finished, from the day before `dueFrom` on. The boxes take turns behind it (`Boxes` with `slab`). For somebody who is signed in, and several of them, the next due first: P4A-05.
3. Add "Find my order" to phone menu, footer and the page "Not found".

**Commit:** `P3B-06 find my order, running order (FR-ORD-04, FR-HOM-01)`

---

## 3C Owner

### P3C-01 · Discount codes in the admin

**Read:** [PAGES 4.7](../PAGES.md#47-discount-codes--admincodes--owner). In the preview: `codes`. List, new, edit, switch off. No deleting: used codes belong to old orders.
Rules: code 3 to 20 characters `A-Z 0-9`, unique (`admin.codes.exists`) · percent 1 to 100 whole, amount and "at most" in steps of 25 fils · end not before start · uses at least 1 · `perCustomerLimit` at least 1. The sentence on top is built from `admin.codes.say*` by a pure function with tests, in both languages.
"Used" and "Given away" come from one grouped query over the orders that are not cancelled. The browser makes the id of a new code, so the same save sent twice makes one. Two owners at once: the last one wins with the whole form, so a page left open since the morning also switches a code on again that was switched off at noon.
**Commit:** `P3C-01 discount codes (FR-ADC-01, 02)`

### P3C-02 · Settings

**Read:** [PAGES 4.8](../PAGES.md#48-settings--adminsettings--owner), blocks 1 to 6. In the preview: `settings`. **Files:** `lib/settings.ts` (fields and rules, for both sides), `services/settings.ts`, `components/admin/settings/`

One form, one Save, one transaction. Rules:

| Block | Rules |
|---|---|
| Delivery | At least one emirate. Fee 0 to 500 AED in steps of 25 fils. Free from 1 to 99 items. Hours ahead 0 to 168, whole numbers |
| Pickup | Branches: name (`TEXT.name`) and address (`TEXT.line`) in both languages, at most 20. Closing one = `isActive: false`, it stays in the list and pickups that are already ordered stay as they are. Hours ahead 0 to 168. |
| Times | Start before end, end at most midnight, no overlap, at most 8. A time that has orders can be removed: the orders keep their `dueFrom` and `dueUntil`, `windowId` becomes empty |
| Closed days | Today or later. If there are orders on that day, say how many before saving |
| Extras | Names in both languages, price 0 to 1,000 AED, question in both languages or in none. Removing = switching off |
| Shop | Phone and WhatsApp through `readPhone`. Tax number 15 digits. Email valid |

**Pause** acts with Save like everything else, and the shop shows it on the next request.
**Edge cases:** two owners save at the same time (settings have no `updatedAt`: the last one wins, each block that was not touched is not sent) · all times removed (allowed, with a warning that nobody can order).
**Tests:** each rule · a changed fee is in the next quote · changed hours are in the next list of times · a paused shop refuses an order that was already on its way.
**Commit:** `P3C-02 settings (FR-ASE-01 to 05, 07)`

---

## End of the phase

### P3-01 · The whole way, tested in a browser

`tests/e2e/order.test.ts`, in the projects `alone` (phone, English), `alone-ar`, `alone-desktop` and `alone-iphone`, because boxes are really sold: guest orders two items with a name and a card for tomorrow, in cash · the same picked up at one of three branches, without a fee · card declined, then paid · Back from the card page and change something · cancel · find the order again. Plus the clock: a guest orders one box in under 90 seconds (`NFR-UX-06`), by hand on a phone, twice, the time is written down.
**Commit:** `P3-01 whole journeys in the browser`

### P3-02 · Loops 1 to 3

[UX-LOOPS](../design/UX-LOOPS.md) for cart, checkout, card, order page, codes, settings. Loop 2 is the most important of the whole project: the client said the journey must be right.

### P3-03 · Phase review, security review, gate 3, hand over

1. Reviewer on the whole phase, up to two rounds.
2. `/security-review`. Every finding is fixed or explained.
3. Gate, `git tag phase-3`, `HANDOFF.md`. The client let this gate go in advance (2026-12-29): Phase 4 begins without waiting.

---

## Edge cases

Besides those of each task and the state tables in PAGES:

| Situation | Expected | Proof |
|---|---|---|
| Fifty people, ten boxes | Ten orders | T1 |
| Double click, reload, lost answer | One order | T2, T11, P3B-03 |
| Two tabs with different carts | The last change counts, no line is lost silently | Browser test |
| The form was open so long that the chosen time is less than 24 hours away | `SLOT_TOO_SOON`, the next possible time is selected, nothing typed is lost | P3A-02, P3B-03 |
| Somebody sends a time in two hours without our form | `SLOT_TOO_SOON` | T15 |
| Midnight between choosing and ordering | The moment counts, not the word: "on 30 December" becomes "tomorrow" and stays possible | P3A-02, unit test of `whenText` |
| A branch is closed while somebody checks out, or while pickups are open | `PICKUP_CLOSED`. Pickups that are ordered stay and show the address | P3B-03, P3B-05 |
| Clock of the phone is wrong | Nothing a customer does depends on it, `now` is the server's. Only two forms of the owner ask the device, before they send: whether a closed day is still to come, there the server decides, and whether the last day of a code is over, there a mistake costs nothing | Reviewer |
| Payment arrives after the 30 minutes | Row of 7.8 | T12 |
| Customer cancels while the kitchen starts | One of them wins, the other is told | P3A-04 |
| Owner removes the item, the extra, the code, the time while somebody checks out | The right message at the right place, nothing typed is lost | P3A-02, P3B-03 |
| Total of 0 (100% code, with free delivery or as a pickup) | Allowed, as a cash order with nothing to collect: the total shows `common.price.free`. Card is not offered for 0 | P3A-02, P3B-03 |
| Emoji, line breaks, 200 characters, right-to-left marks in texts | Cleaned or shown correctly, also on receipt | Unit, by hand |
| Mail server or gateway down | The order exists | P3A-05, P4C-02 |
| App restarted in the middle of an order | All or nothing | Transaction, by hand |

## Security

| Threat | Protection | Proof |
|---|---|---|
| Changed price, total, stock or discount | Only ids and numbers come from the browser | T3 |
| A time under 24 hours, or no fee for a delivery | Both are decided on the server: `checkTime`, and the fee follows from whether there is an address | T15, T16 |
| Reading or cancelling foreign orders | Token of 128 bits, actions take only the token | Test with number and id |
| Guessing order numbers | They are drawn, not counted (`BR-23`). Number and email, limits, one neutral answer | P3A-02, P3B-06 |
| Marking an order as paid | `finishDemoPayment` refuses in production and with a real provider. Otherwise only the signed webhook | Test |
| Card data on the server | Never sent | Browser test |
| Blocking all boxes with fake orders | At most 50 boxes in one order (since P6-03), limits, three open cash orders, unpaid card orders end after 30 minutes. Before real cards more is needed: P7-04, step 7 | P3A-02, 06 |
| Trying out codes | Limit per address | P3A-06 |
| Personal data in logs and addresses | Only order numbers and ids | Reviewer, search in the log after a test run |

## Ready for many

Placing an order: about 12 short statements in one transaction, no network inside. All deliveries for the same time wait for each other for a few milliseconds: that is wanted. Pickups do not. The quote: four queries for any cart, up to six more with a code. Measured in P3A-07.

## Gate 3

The client orders on their phone: four boxes (free delivery), one as a gift with a name and a card for tomorrow, one to pick up at a branch (no fee), once in cash and once by card, once declined. They see that nothing earlier than 24 hours can be chosen. They change the order on the card page, cancel one, find one again. As the owner they pause the shop and create a code. **Then ask the open questions once more, this time with the real thing in front of them.**

## Traps

- Inside a transaction **throw** `Refusal`. Returning keeps what was already written.
- Prisma's `updateMany` cannot compare two columns or return rows. Use `$executeRaw` and `$queryRaw` as tagged templates.
- `redirect()` works by throwing. Never call it inside `try`.
- `after()` runs after the answer. Pass values into it, do not read cookies there.
- A transaction that waits longer than 5 s for a connection fails with `P2028`: answer `UNKNOWN`, the browser keeps the key and sends it again.
- PostgreSQL breaks off the whole transaction after an error. A `P2002` can only be caught **outside** of it, and then everything of that try is undone.
- Never test races with one connection: check that the pool of the tests has at least 10.
- `position: fixed` in the preview's checkout bar becomes `sticky`.
