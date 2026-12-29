# Phase 2: The range

**Goal:** everything around the six chocolates works, on both sides. Customers look around, the owner manages.
**Afterwards one can see:** the complete home page and item page with notes, offers, gift options and the earliest time for a delivery. The owner signs in, changes a price, a photo or the stock, and the shop shows it.
**Read first:** [REQUIREMENTS 2](../REQUIREMENTS.md#2-business-rules) with the worked examples, [ARCHITECTURE](../ARCHITECTURE.md) 5, 7.1, 7.3, 7.5, 7.6, 7.7, 8, 10, [PAGES 3.1 to 3.3, 3.11](../PAGES.md#3-shop), [4.1, 4.4, 4.6](../PAGES.md#4-admin).
**Order:** 2A, 2B, 2C, then the loops. 2A has no screens and is needed by everything later.

**Contents:** [Already there](#already-there) · [2A Rules](#2a-pure-rules) · [2B Shop](#2b-shop) · [2C Admin](#2c-admin) · [End of the phase](#end-of-the-phase) · [Edge cases](#edge-cases) · [Security](#security) · [Ready for many](#ready-for-many) · [Gate 2](#gate-2) · [Traps](#traps)

---

## Already there

Parts of earlier tasks that the tasks below connect. Use them, do not build them again. Which task is done stands in [PHASES](../PHASES.md#phase-2-the-range) only.

| For | There is | Connected by |
|---|---|---|
| Notes and offers | `noteFor`, `isRare`, `oldPriceOf` in `rules/shop.ts` · `getMostOrderedId()` in `queries/shop.ts` · `components/ui/note.tsx`. | P2B-02 |
| Liquid in a tile | `Ground` with `live`, used by `components/shop/tile.tsx` | |
| An open page stays true | `components/shop/refresh.tsx`, stands on home and item page | |
| Times | `listTimes`, `checkTime`, `teamMayChoose` in `rules/times.ts` · `whenText` in `lib/when.ts` · `dubaiDay`, `atDubai`, `dayFromDb` in `lib/dates.ts` | P2B-03 |
| The form of an item | `item/choose.tsx` (quantity, button, its limit) · `Fold`, `Field`, `OptionRow`, `Quantity` in `components/ui` · `PLAQUE_MAX`, `CARD_TEXT_MAX`, `MAX_QUANTITY` in `lib/limits.ts` | P2B-03 |
| Links to pages that do not exist yet | Behind `all` in `header.tsx`, `phone-menu.tsx`, `footer.tsx`, seen on `/style` | P2B-04 |
| Admin | `AdminFrame`, `Sidebar`, `Table`, `SaveBar` (brings `LeaveGuard` along), `sign-in.tsx` in `components/admin`, seen on `/style/admin` | 2C |
| Prices and addresses that are typed | `readMoney`, `isCoin` in `lib/money.ts` · `slugify` in `lib/slug.ts` · the longest texts as `TEXT` in `lib/limits.ts` | P2C-04 |
| Transactions that are refused | `throw new Refusal(…)` inside, `settle(…)` around it, both in `lib/result.ts` | P2C-04, P2C-06 |
| Photos | `savePhoto` in `services/photos.ts`, `UPLOAD_MAX_BYTES` | P2C-05 |

**Whoever builds a page adds it to `scripts/pages.mjs`**, otherwise the layout, contrast and accessibility checks never see it.

---

## 2A Pure rules

All in `src/server/rules`. No database, no clock, no `next`, no `async`. Input and output types from [ARCHITECTURE 5, Contracts](../ARCHITECTURE.md#contracts). Write the test table first, then the function.

### P2A-01 · Rule: totals

**File:** `rules/totals.ts`, `tests/unit/totals.test.ts`

1. `calculateTotals(input: PricingInput): Totals`, exactly as in [ARCHITECTURE 7.1](../ARCHITECTURE.md#71-totals). About 25 lines.
2. **Tests:** all twelve worked examples of REQUIREMENTS 2, written as a table with the same names, so that both can be compared by eye.
3. More tests: empty cart (everything 0, also delivery) · 100% off · fixed amount larger than the goods · percent with a maximum · rounding exactly in the middle (`22.875` → `23.00`) · no tax number (`vatRateBps: 0`) · free from 1 item · fee 0, which is also how a pickup is calculated.
4. **2,000 random carts** from a fixed seed (a few lines, no package): total = subtotal − discount + delivery · discount between 0 and subtotal · everything divisible by 25 except VAT · `itemsUntilFree` is 0 exactly when delivery is 0 · nobody pays less for more of the same item, apart from the delivery that falls away.

**Commit:** `P2A-01 totals with all worked examples (BR-02 to 07)`

### P2A-02 · Rule: times for delivery and pickup

**File:** `rules/times.ts`, `tests/unit/times.test.ts` · **Read:** [ARCHITECTURE 7.3](../ARCHITECTURE.md#73-times-for-delivery-and-pickup)

**This is the client's rule: never earlier than 24 hours after ordering.**

`listTimes(input: TimesInput): Times`, the same for a delivery and for a pickup, only the input differs. Times of the day sorted by start. Each time becomes two moments with `atDubai`, and only moments are compared: then midnight and the end of the year need no rule of their own. A closed day keeps its times in the list, because the team may choose them all the same.

**Tests**, on 28 December, with the times 10–13, 13–16, 16–19, 19–22 and 24 hours:

| Now (Dubai) | `first` |
|---|---|
| 00:00, 09:59 and 10:00 | 29 December, 10–13. **Exactly 24 hours is enough** |
| 10:01 | 29 December, 13–16 |
| 14:00 | 29 December, 16–19 |
| 19:00 | 29 December, 19–22 |
| 19:01 and 23:59 | 30 December, 10–13 |
| 14:00, tomorrow closed | 30 December, 10–13 |
| 14:00, tomorrow 16–19 full | 29 December, 19–22 |
| 13:00, 2 hours ahead | 28 December, 16–19 |
| 13:00, 0 hours ahead | 28 December, 13–16 |
| no times, or all 31 days closed | `null` |

Also: `maxOrders: 0` is always full · too soon **and** full says `TOO_SOON` · a day that is closed and has bookings is closed · a time that ends at midnight · 31 December to 1 January · the list has exactly 31 days and begins with today.

**`checkTime(times, when)`** answers whether a chosen time is still possible: `null`, or `SLOT_TOO_SOON`, `SLOT_FULL`, `SLOT_UNAVAILABLE`. `placeOrder` uses it. The form of the checkout needs nothing of it: `closed` and `reason` stand in the list it already has. **Tests: T15** (23 hours and 59 minutes: refused, exactly 24 hours: accepted) · yesterday, the 32nd day, a closed day and an id that does not exist are `SLOT_UNAVAILABLE`.

**`teamMayChoose(times, when, now)`** for the admin: true while the end of the time is still ahead. Too soon, full and closed are only a hint there.

**Commit:** `P2A-02 times, never earlier than 24 hours (BR-11)`

### P2A-03 · Rules: codes and statuses

**Files:** `rules/codes.ts`, `rules/status.ts` with tests

**`checkCode(code, order)`** returns the first that applies, in this order, otherwise `null`:

| # | Condition | Code | `details` |
|--:|---|---|---|
| 1 | not active | `CODE_UNKNOWN` | |
| 2 | `now` before `startsAt` | `CODE_NOT_STARTED` | `date` |
| 3 | `now` after `endsAt` | `CODE_EXPIRED` | `date` |
| 4 | `assignedOnly` and not on this account | `CODE_NOT_YOURS` | |
| 5 | `used >= usageLimit` | `CODE_LIMIT` | |
| 6 | `usedByCustomer >= perCustomerLimit` | `CODE_USED` | |
| 7 | subtotal below `minSubtotalFils` | `CODE_MIN_SUBTOTAL` | `minFils`, `missingFils` |

`CodeFacts` = the fields of `DiscountCode` named here. `used` and `usedByCustomer` are counted from the orders that are not cancelled (P3A-01). "Ends on 31 December" is stored as the last millisecond of that Dubai day. `cleanCode(text)`: Latin digits, no spaces, no invisible characters (a code copied from an Arabic message brings direction marks along), upper case.

**`nextStatus(status)`**: NEW → PREPARING → OUT_FOR_DELIVERY → DELIVERED → `null`. AWAITING_PAYMENT and CANCELLED → `null`.

**`effectsOf(order, to)`** with `OrderFacts = { status, paymentMethod, paymentStatus, isLate }`. `isLate` = `dueUntil <= now`, the service calculates it: an order for 4 to 7 pm is not late at 6:59, but at 7:00. Meaning of each effect: [ARCHITECTURE 7.5](../ARCHITECTURE.md#75-changing-a-status).

`tellByDefault` is gone since P4C-02: "Tell the customer" is ticked wherever there is a message (`rules/messages.ts`).

| From → to | stock | payment | becomesCash | needsNewTime | tellByDefault |
|---|---|---|:-:|:-:|:-:|
| NEW → PREPARING | | | | | no, there is no message |
| NEW, PREPARING → OUT_FOR_DELIVERY | | | | | yes |
| NEW, PREPARING, OUT_FOR_DELIVERY → DELIVERED | | cash: PAID | | | yes |
| anything → CANCELLED | GIVE_BACK | from DELIVERED, cash: UNPAID | | | yes |
| DELIVERED → NEW, PREPARING, OUT_FOR_DELIVERY | | cash: UNPAID | | yes | no |
| OUT_FOR_DELIVERY → NEW, PREPARING | | | | yes | no |
| PREPARING → NEW | | | | | no |
| CANCELLED → anything | TAKE | see below | a card order that is not PAID | if late, but not to DELIVERED | no |
| AWAITING_PAYMENT → anything but CANCELLED | | see below | yes | if late, but not to DELIVERED | no |
| to the same status, or to AWAITING_PAYMENT | never: `effectsOf` throws, the service answers `VALIDATION` before | | | | |

**Payment in the two rows "see below"**, after `becomesCash` was applied: a cash order that goes to DELIVERED is `PAID`, every other cash order is `UNPAID`, a card order that is paid stays as it is (`null`).

A test runs through **all** 6 × 6 pairs for five payments (cash unpaid, cash paid, card paid, card unpaid, card refunded), late and not late, so that no case is forgotten.

**Commit:** `P2A-03 codes and statuses (BR-15, FR-DSC-03)`

---

## 2B Shop

### P2B-01 · Query of the shop

**Files:** `server/queries/shop.ts`, `rules/shop.ts`, `components/shop/refresh.tsx` · **Read:** [ARCHITECTURE 7.7](../ARCHITECTURE.md#77-what-stands-where-on-the-home-page), `BR-17` to `BR-22`, `BR-28`

1. `getShop()` and `rules/shop.ts` exist since P1-08, and the database already gives the items in the order of `BR-18`. New is one more pure function: `noteFor(item, now, mostOrderedId)`. The old price of an offer (`oldPriceOf`) exists since then too.
2. `getMostOrderedId(now)`: one SQL sum over `OrderItem` joined with `Order` of the last 30 days without `CANCELLED` and `AWAITING_PAYMENT`, highest quantity, only items that are in the shop. Remembered 10 minutes in the module, the promise and not its answer: many visitors at once ask once. An error is not remembered. No orders: `null`.
3. **`Refresh`** (client, no output): `router.refresh()` as soon as the page is older than 25 s, looked at every 3 s while it is visible and at once when it becomes visible again, so nothing is ever older than 30 s. First it asks `/api/health`: a refresh that gets no answer loads the whole page, and one would see the error page of the browser. Without a connection it asks again after 3 s, because a phone is often unlocked before its connection is back. Used on home and item. **It empties the memory of the earlier pages in Next.js**, so "Back" asks the server once more, and the browser goes to the old place too early. `FocusOnChange` remembers the places and does it again, and once more in the next frame if the address has a `#`: the browser goes there after everything else. **A refresh can take a box off the stage** (sold out, hidden) while it is current or in the middle of a turn: `Boxes` then shows the first one. Test it.

**Tests:** order with and without places · each note alone and the priority between two · "Only 3 boxes left" at the warning level and one above it · day 14 and day 15 for "New" · old price equal or lower: no offer · equal sales: the older item.
**Commit:** `P2B-01 order, notes and offers (BR-18 to 22, 28)`

### P2B-02 · Grid and "From our kitchen to your door"

**Read:** [PAGES 3.1, 3.2](../PAGES.md#32-a-tile-of-the-grid), [DESIGN, Tile](../DESIGN.md#tile). In the preview: `tile`, `home`. **Files:** `components/shop/{tile,grid,who-we-are}.tsx`, `lib/words.ts`, `app/tile.css` (imported in `globals.css`), `app/[locale]/(shop)/page.tsx`

1. It replaces the plain list that P1-08 put there. Section `id="all"`, three columns, phones two, running to both edges. The list gets its distance to the header from the padding of `.page`; a grid without `.page` needs `scroll-margin-top: var(--head)` or the same padding. The state "Nothing for sale at all" with `Empty` and `WhatsApp` is there already, keep it.
2. **The page asks for the notes:** `getMostOrderedId()` beside `getShop()` in the same `Promise.all`, one `now` for the whole page, then `noteFor(item, now, mostOrderedId)` for each item. This function alone decides what a tile says; the page's own question `stock === 0` stays for the price on the stage.
3. **Grid** (server) gives every tile its price and note. `NEW` and `MOST_ORDERED` stand at the top start, `LEFT` under the price, `SOLD_OUT` instead of the price.
4. **`Tile`** (client): `Ground`, piece, `h3` with a link over the whole tile. It knows itself when it is reached: by the mouse, by the focus, and on touch by an `IntersectionObserver` with `rootMargin: '-50% 0px'`, which marks the row in the middle. Only then its ground is painted (`Ground` with `live`). An element of its own for the whole grid, as planned, would have to look for its tiles in the page. A sold-out tile is never live.
5. **Who we are,** a section of its own **outside `#all`**: two browser tests (`item`, `refresh`) take the last link in `#all` for the last chocolate. Places in the order of the enum joined with `joinWords` (`Intl.ListFormat`) in the page's language, fee, number. `home.who.free` when nothing costs anything. `home.who.pickup` when the shop offers it. Its link "About us" comes with P2B-04.
6. The states of the table in PAGES 3.1.

**Edge cases:** five items (the empty place stays plain) · one item · all sold out · names of two lines (tiles of a row stay equally high) · an item without photo between others · seven emirates in one sentence.
**Commit:** `P2B-02 grid with live tiles (FR-HOM-04 to 06)`

### P2B-03 · One chocolate, complete

**Read:** [PAGES 3.3](../PAGES.md#33-one-chocolate--shopslug), `BR-12`, `BR-13`. In the preview: `item` with `&gift=1`, `plaque`. **Files:** `components/shop/item/{choose,gift,plaque,ready}.tsx`, `queries/times.ts`, `queries/extras.ts`, `lib/plaque.ts`, `app/[locale]/(shop)/shop/[slug]/not-found.tsx`

1. **`getTimes(now): Promise<{ delivery: Times; pickup: Times | null }>`**: settings, times of the day, and one `groupBy` of booked deliveries by `windowId` and `dueFrom` for the next 31 days (not cancelled, no pickups). The times of the day are the table `TimeWindow`, the closed days a list of dates in the settings (`dayFromDb` makes the text). The key of `booked` is `${dubaiDay(dueFrom)} ${windowId}`. Then `listTimes` once for each way. `pickup` is `null` when the shop does not offer it, and has neither bookings nor limits.
2. **How long it takes:** `common.when.ahead` stands there since P1-09, behind it now `item.early` with `whenText`. No delivery possible: `item.onlyPickup` and the earliest pickup with `common.when.aheadPickup`. Neither: `item.noDelivery` with the phone number, the button stays away.
3. **Make it a gift** (`Fold`): name on the plaque (only `hasPlaque`), then each available extra. The small line that says what is inside is made of their names (`joinWords`), so it can never name something the owner has switched off. Ticked extra with a question: text field directly below.
4. **Name on the plaque:** at most 20 characters (`PLAQUE_MAX`) counted with `Intl.Segmenter`, so that an Arabic letter with a vowel mark counts once. Allowed: letters, marks, digits, spaces and `.,'-&!،` (`/^[\p{L}\p{M}\p{N} .,'’\-&!،]*$/u`). Anything else is left out while typing, without a message. Many spaces become one. At most three marks on one letter. The plaque beside the field, on narrow phones below it, shows it in the display font, direction by `dir="auto"`. Its picture is `docs/design/assets/plaque.webp`, reduced to 480 px, as `public/plaque.webp`, used as a CSS background with the crop of `.ptab` in the preview.
5. **State of the form** in one reducer-free component (`Choose`): quantity, name, extras with texts. It is remembered per box until the tab is closed, because the other language is another document. The price on the button = (price + extras) × quantity, calculated from the numbers the server sent. **It is only a display**, the server calculates again.
6. **Limits:** quantity up to `min(50, stock)`. `common.note.left` or `item.limit`. The place for it exists since P1-09 (`why` in `item.css`).
7. **Contents:** `item.contains` with `Intl.ListFormat`, `item.best` or, without weeks, `item.keep`.
8. **Sold out:** `item.soldOut` with up to three available items as small tiles, in the order of the grid (`Ready`).
9. **Gone:** hidden, removed or unknown address: status 404 with `item.gone.*` and the grid. A `not-found.tsx` beside the page, built like the one of the shop: the page calls `notFound()` already, in `generateMetadata` too, because only then the title is right.

**Edge cases:** the box sells out while the page is open (the refresh says "Sold out" and shows what is ready) · the 24 hours move on while the page is open (the refresh says the new earliest time) · stock falls below the chosen quantity · name with 20 Arabic letters and vowel marks · text pasted with line breaks · the language is changed (quantity, name and extras stay as they are) · extra switched off meanwhile · item without extras and without plaque: no "Make it a gift".
**Tests:** counting and cleaning of the name · price on the button for all combinations (unit) · browser: open the gift, type a name on a phone, the plaque is visible above the keyboard (`window.visualViewport`), the price changes.
**Commit:** `P2B-03 one chocolate, complete (FR-ITM-03 to 09, BR-12, 13)`

### P2B-04 · About us and legal pages

**Read:** [PAGES 3.11](../PAGES.md#311-about-us-and-legal-pages). One small component `TextPage` (title, content), and `LegalPage` for the three legal pages, which are built alike. About us: text from the settings, line breaks become paragraphs, never HTML. Facts about delivery, the hours ahead (`info.about.ahead`) and, if it is offered, pickup with every active branch, its address and "Open the map", all from the settings. Times that follow each other are said as one: "10 am to 10 pm" (`openHours`). The map link is `mapLink(address)` in `lib/map.ts`, which the checkout, the order page and the admin use later. Legal texts from `messages/*/info.json`, with `info.draft` as a visible line when `APP_ENV` is not `production`. **Links:** take away the `all &&` before `/about` in `header.tsx`, `phone-menu.tsx` and `footer.tsx`, and before `/refunds`, `/privacy` and `/terms` in `footer.tsx`. `/track`, `/sign-in` and `/cart` keep it, their pages come later. "About us" also below "From our kitchen to your door" on the home page.
**Commit:** `P2B-04 about us and legal pages (FR-HOM-07)`

### P2B-05 · Titles, sitemap, data for search engines

1. `generateMetadata` on every page: title and description. The one address without query (`canonical`) stands in the layout of the shop. The other language needs nothing: next-intl names `en`, `ar` and `x-default` in the header `Link` of every answer, which search engines read like `alternates.languages`.
2. `sitemap.ts` (home, items, about, legal, both languages, `lastModified` of items) and `robots.ts` (no admin, account, cart, checkout, orders, api). Outside production `robots.ts` forbids everything. **`export const dynamic = 'force-dynamic'` in both:** they lie outside `[locale]`, so Next.js would build them once, without settings, and the shop would stay forbidden for search engines for ever.
3. Item page: JSON-LD `Product` with one offer (price as `165.00`, `AED`, availability). Built with `JSON.stringify` and `<` replaced by `\u003c`. It is data and not a program, so it needs no nonce. This is the only allowed `dangerouslySetInnerHTML`, Biome is told why at the place.
4. Pages with a secret link: `robots: { index: false }` and `referrer: 'no-referrer'`. They come with Phase 3, and so does this line.

**Tests:** an item name with `</script>` does not break the page (the three pages below `/style` answer 404 in production already, only the proof is missing) · the finished build started with `APP_ENV=production` allows the shop in `/robots.txt` and answers `/style` with 404, with `local` it does neither.
**Commit:** `P2B-05 titles, sitemap, product data (NFR-SEO-01)`

---

## 2C Admin

### P2C-01 · Team sign-in and roles

**Read:** [ARCHITECTURE 8](../ARCHITECTURE.md#8-sign-in-and-roles), [PAGES 4.1](../PAGES.md#41-sign-in--adminlogin). **Files:** `server/session.ts`, `server/actions/wire.ts`, `server/log.ts`, `server/notifications/{mail,messages,password}.ts`, `lib/auth-client.ts`, `app/[locale]/admin/(sign-in)/`, `app/[locale]/admin/(panel)/`

1. **`server/session.ts`** (not `lib/session.ts`: that one remembers things in the browser)
   ```ts
   export const currentUser = cache(async (): Promise<{ id; name; email; role } | null>)   // from the session in the database. banned → null
   export async function requireRole(role: 'staff' | 'owner'): Promise<User>
   // nobody, or a customer → redirect to /admin/login · staff on an owner page → notFound()
   ```
   No cookie cache of Better Auth: a changed role or a switched-off account must count at once.
2. **`wire.ts`** as in [ARCHITECTURE 5, rule 2](../ARCHITECTURE.md#5-code-rules). `teamAction` checks the role **before** it looks at the input, answers `NOT_ALLOWED`, then `safeParse`, answers `VALIDATION` with the first wrong field, then calls the function. An unexpected error is logged with the name of the action, without the input, and answered with `UNKNOWN`. **Prisma repeats the whole input in the message of a `PrismaClientValidationError`**, names and phone numbers too, also with `errorFormat: 'minimal'` (**checked**). So log its name, its `code` and only the last line of its message. Test: a wrong type beside a name, and the name is not in the log.
   **One zod helper for every text**, `lib/text.ts`, comes with its first user (P2C-04): trimmed, longest length, without the character `\u0000` (PostgreSQL refuses it with an error). Every schema with a text uses it.
3. **Sign in, forgot, reset go through the browser client** (`better-auth/client`, `lib/auth-client.ts`; the one for React only adds hooks that nobody needs here), not through `auth.api` in an action: **the limits of Better Auth only count requests to `/api/auth`.** Calls on the server would allow unlimited guessing.
4. **`mail.ts`**: `sendMail(to, { subject, text })` with nodemailer, and `messages.ts` with the words of each email. In this phase there is only the one with the password, as plain sentences from `email.password.*`. Phase 4 gives it a layout (`html`).
   **Without Docker there is no mail catcher**, so nothing takes the email. Build it all the same: the tests replace `sendMail` (`vi.mock`) and read the link from the call. Seeing a real email in Mailpit is then open, it stands in [PROGRESS, Not checked yet](../PROGRESS.md#not-checked-yet).
5. `sendResetPassword` in `auth.ts`: only for roles `staff` and `owner`, link `${APP_URL}/${teamLocale}/admin/reset?token=${token}`. The reset page removes the token from the address bar after reading it. The function is there and only the sending is missing.
   **Do not wait for the mail server:** Better Auth waits for `sendResetPassword` before it answers (**checked** in 1.7.32). With `await` a known address would answer later than an unknown one, and anybody could find out who is in the team. So start the sending, catch its error and log it without the address.
6. **Messages:** one neutral text for wrong email, wrong password and switched-off account (`admin.login.wrong`). `admin.login.tooMany` after answer 429. A signed-in customer sees `admin.login.noAccess`.
7. After signing in: owner → `/admin` (until Phase 5 it redirects to `/admin/items`), staff → `/admin/orders` (until Phase 4 `/admin/stock`). The panel layout calls `requireRole('staff')` and puts `AdminFrame` around the page: role, name, number of new orders (0 until Phase 4). Pages that are not built yet are missing in the sidebar (`COMING` in `sidebar.tsx`): whoever builds one takes it out of that list. **Every page calls `requireRole` itself**: layouts are not run again on every navigation, and a page is run and sent even when the layout above it refuses (**checked**).
8. Connect what P1-11 only shows: `components/admin/sign-in.tsx` asks Better Auth, below its button stands "Forgot password?", and "Sign out" in the sidebar ends the session. It keeps `data-leaves`, so unsaved changes are asked about before.
9. Create `/admin/items` (owner) and `/admin/stock` (staff) as empty pages with their title and `requireRole`, so that signing in leads somewhere and P2C-02 has something to test. P2C-03 and P2C-06 fill them.
10. `admin/(panel)/error.tsx`: a page that breaks keeps the frame of the admin and gets a sentence of its own. The one of the shop says "Your cart is safe." Beside it `not-found.tsx` and `[...rest]/page.tsx` (`requireRole('staff')`, then `notFound()`): until now an unknown address of the admin shows the page of the shop.

**Tests** (integration, next to the existing ones): switched-off account cannot enter and an open session ends · password email only to the team · a link works once and ends after 24 hours · eleven wrong tries are slowed down · the answer comes before the email is sent, and is the same when the mail server is off. They go into `tests/integration/sign-in.test.ts`, which has the helpers for people and cookies.
**Commit:** `P2C-01 team sign-in and roles (FR-ADM-01, NFR-SEC-01)`

### P2C-02 · The access test

**File:** `tests/integration/access.test.ts`, `tests/e2e/access.test.ts`. **Written before the admin pages, so that it grows with them.**

1. **Actions:** import every file in `server/actions/admin/` (`import.meta.glob`), call every export without input as nobody, customer, staff, owner. Expected: `NOT_ALLOWED` for the first two and for staff on owner actions, `VALIDATION` for those who may. Which actions staff may call is a **list in the test**, so that opening one up is a conscious step. Sessions are real: somebody signs in, the cookie goes through a mocked `next/headers`.
2. **Every export is built with `teamAction`:** a plain text search over the files, it fails for any `export async function`.
3. **Every page** below `admin` asks `requireRole(` in the first line of its default export. Which pages are open to everybody and to staff are two exact lists.
4. **In the browser:** all addresses of the map in PAGES 2 as nobody (login), customer (no access), staff (404 on owner pages). Later the handlers `api/uploads` and `api/export/*`.

**To prove that it works:** for a moment add an action without `teamAction` and remove `requireRole` from a page, see both turn red, undo it. There is no real action yet; from P2C-03 on the test also fails when it finds none.
**Commit:** `P2C-02 nobody gets in who should not (NFR-SEC-01)`

### P2C-03 · List of chocolates

**Read:** [PAGES 4.6](../PAGES.md#46-chocolates--adminitems--owner). In the preview: `items`. **Files:** `app/[locale]/admin/(panel)/items/page.tsx`, `server/queries/items.ts`, `server/actions/admin/items.ts`

Rows: photo, name, price, stock, `admin.items.place`. An item without a price (0) shows none, because `Price` writes "Free" for 0. "Show removed chocolates" opens below the list, each with "Restore". `removeItem(id)`: `archivedAt = now`, `isVisible = false`, `stagePosition = null`. `restoreItem(id)`: back, hidden, without place, and its page opens; "Undo" right after a removal (P2C-04) brings back both, the place only if nobody has taken it. Restoring shows the new state with `refresh()`. Removing does not: the page that is open would say "not found" before the list appears. The list is the `Table` of `components/admin`.

**Two texts are new** in both languages, one for the message after removing (with "Undo") and one for the warning of `BR-28`. P2C-04 adds them, because it is the first to show them:

```
admin.edit.gone       {name} was removed.                                 تمت إزالة {name}.
admin.edit.noPhoto    No photo yet. The shop shows only its background.   لا توجد صورة بعد. تظهر في المتجر خلفيتها فقط.
```

**Commit:** `P2C-03 list, remove, restore (FR-AMN-01, 06)`

### P2C-04 · Editor: texts, price, stock, places

**Read:** [PAGES 4.6, One item](../PAGES.md#46-chocolates--adminitems--owner), [ARCHITECTURE 7.6](../ARCHITECTURE.md#76-editing-stock-and-items), `BR-01`, `BR-17`, `BR-22`, `BR-28`. In the preview: `editor`. **Files:** `items/new`, `items/[id]`, `components/admin/items/{editor,selling,ground-choice,shop-block}.tsx`, `services/items.ts`

```ts
type ItemInput = {
  key: string;                                         // of this one save. A new one keeps it as its id
  saved: { id: string; updatedAt: Date } | null;       // the version that was open. null: a new one
  nameEn; nameAr; descriptionEn; descriptionAr: string;
  slug: string; ground: Ground; hasPlaque: boolean; isVisible: boolean; stagePosition: 1 | 2 | 3 | 4 | null;
  allergens: Allergen[]; shelfLifeWeeks: number | null;
  priceFils: number; compareAtFils: number | null;      // 0: no price yet, the item stays hidden
  seen: number; wanted: number; lowStockAt: number;     // stock by difference, as on the stock page
  photos: { id: string; altEn: string; altAr: string }[];   // in their order, the first is the cover
};
```

1. **One form, one Save.** Only what somebody has changed is kept in the browser, everything else is what the server said last. "2 unsaved changes" is the number of fields that differ from it. So a change that is taken back is none, and "Save anyway" replaces only the fields one has touched.
2. **`saveItem`** in one transaction: first a lock that lets one save pass after the other (`pg_advisory_xact_lock`), so that two new chocolates never get the same address or place; then lock the item and the one whose place it takes, by id, with `FOR NO KEY UPDATE` (**not** `FOR UPDATE`: that and an order at the same moment would wait for each other, [ARCHITECTURE 7.4](../ARCHITECTURE.md#74-placing-an-order), last paragraph), compare `updatedAt` (`CHANGED_MEANWHILE`), check the rules below, stock by difference, never by number, photos (attach, detach, `position`, texts), `publishedAt` when it becomes visible for the first time, `updatedAt` always, and **last** `slug` and the places (empty both, then set).
3. **Rules on the server**, the browser only shows them earlier:

   | Rule | Answer |
   |---|---|
   | Visible needs names, sentences and a price above 0 | `VALIDATION`, `field: 'isVisible'`, the page shows `admin.edit.missing` with the list. The database refuses it too |
   | Price and old price in steps of 25 fils, at most 10,000 AED (`lib/item.ts`, the same on both sides) | `admin.edit.priceStep` |
   | Old price above the price | `admin.edit.oldLower` |
   | Stock 0 to 9,999, weeks 1 to 99 | `admin.edit.countBad`, `weeksBad` |
   | Address: from the English name, changeable, unique. Taken: `-2`, `-3` | |

4. **Moving background:** the only place in the admin where the ground moves, four small canvases, `role="radiogroup"`.
5. **Landing page:** Not there, 1 to 4, each with the name of who has it now. `admin.edit.landingNeedsCut` when the cover has a background.
6. **Leaving:** `LeaveGuard` asks. "Back" cannot be asked about, so what was typed waits in `sessionStorage` and is there again. **Removing:** dialog, then back to the list with "Undo".
7. **What the server refuses** stands in the bar beside Save (`Refused`), with a way to do something about it: "Look at it" and "Sign in" open in a new tab, because this page is not saved.
8. **What customers see of it** is tested once for all in `tests/e2e/changes.test.ts`: these tests change the shop for everybody, so they are a project of their own (`alone`) and run after all others.

**Edge cases:** two owners edit the same item · an order arrives between opening and saving (stock by difference) · price typed with Arabic digits or a comma · the price of a visible box is emptied (refused with the reason) · saved without a photo and visible (allowed, with the warning from P2C-03) · Save pressed twice · session ended meanwhile (`NOT_ALLOWED`, nothing typed is lost).
**Tests** (integration): each rule · swapping places, also with a third item · parallel saves · stock stays right when sold meanwhile · past orders do not change (later, in Phase 3: price change after an order).
**Commit:** `P2C-04 item editor (FR-AMN-02, 03, 08, 10, 11)`

### P2C-05 · Editor: photos

**Read:** [PAGES 4.6, Photos](../PAGES.md#46-chocolates--adminitems--owner). **Files:** `components/admin/items/{photos,file-pick}.tsx`, `use-uploads.ts`, `use-drag.ts`, `app/api/uploads/route.ts`

1. **`POST /api/uploads`**: one file per request as the raw body. Order of checks: `Origin` equals `APP_URL` · owner · `Content-Length` at most 12 MB, and the reading stops at the limit even if the header lied · `savePhoto`. The answer is a `Result` like that of an action: 201 with the row, 400 or 413 with `VALIDATION`, 403 with `NOT_ALLOWED`.
2. **In the browser:** `<input type="file" multiple accept="image/jpeg,image/png,image/webp">` and dropping files. At most 2 uploads at a time (`lib/in-turns.ts`), progress with `XMLHttpRequest`, each photo on its own. A file that cannot be used is taken out and the reason stands below. One that got lost on the way stays with "Not uploaded", "Try again" and "Remove", and nothing is saved before that is decided. The others go on. At most 30 photos for one chocolate.
3. **Selected photo:** Replace (uploads a new one, which takes the place and the description), Make it the cover, Move earlier, Move later, Remove with "Undo", description in both languages.
4. **Order by dragging** with pointer events (`use-drag.ts`), and the buttons as the alternative. A mouse takes a photo along at once, a finger after resting on it for a moment, otherwise it scrolls the page.
5. All changes wait for Save. Photos that were uploaded but never saved are removed by the clean-up of P3A-05 after 24 hours.
6. Phone: the camera and the photo library open by themselves.

**The client's example is a test:** five photos, one is replaced, the other four keep their id, place and text.
**Edge cases:** the same file twice (two photos, fine) · 30 files at once · connection lost at 60% · iPhone photo (HEIC becomes JPEG by itself, otherwise `admin.edit.photoBad`) · transparent picture with nothing in it · replaced cover without background by one with background (the landing page hint appears) · leaving while uploading.
**Commit:** `P2C-05 photos, one at a time (FR-AMN-04, 05, 09)`

### P2C-06 · Stock on one page

**Read:** [PAGES 4.4](../PAGES.md#44-stock--adminstock--owner-and-staff), [ARCHITECTURE 7.6](../ARCHITECTURE.md#76-editing-stock-and-items). In the preview: `stock`. **Files:** `stock/page.tsx`, `components/admin/stock/form.tsx`, `services/stock.ts`, `server/actions/admin/stock.ts`

1. `listStock()`: all items that are not removed, also hidden ones.
2. `adjustStock(db, { key, rows }, now)`: only changed rows, one transaction, items locked by id, then the difference (`rules/stock.ts`, the editor uses it too). Raw SQL, so that `updatedAt` stays as it is: it belongs to the editor. The answer says for each item the new number and how many were sold meanwhile. A removed one has no row in it.
3. The row says `admin.stock.corrected` when something was sold, `admin.stock.changed` when somebody else changed it. **No answer came:** nobody knows whether it was saved. Everything typed stays and cannot be changed for the moment, and the next "Save" sends the same with the same key (`lib/key.ts`). The server writes that key together with the numbers, so a save that is in already changes nothing. "Discard" reads the numbers again, and without a connection everything stays as it is. The page also reads them again when it opens, because "Back" shows it from memory.
4. Minus and plus are 44 px, the number is a field with `inputmode="numeric"`. Holding a button does not repeat: simple.

**Tests:** shown 10, typed 30, sold 2 meanwhile → 28 · shown 5, typed 0, sold 3 meanwhile → 0, not negative · two people save at the same time · an item that was removed meanwhile is skipped and named · the editor can still save after the stock was changed here.
**In the browser:** sold out here means sold out in the shop on the next visit, and on an open page within 30 seconds (`FR-AST-03`).
**Commit:** `P2C-06 stock on one page (FR-AST-01 to 04)`

---

## End of the phase

### P2-01 · Loops 1 to 3

[UX-LOOPS](../design/UX-LOOPS.md) for home, item page, editor, stock, and once more for the frame of the admin with its sign-in, which has 29 of 40 so far. Two walks count most here: *"find a gift for tomorrow with one thumb"* and *"I am the owner, on my phone, and want to change one of five photos"*.

### P2-02 · Phase review, gate 2, hand over

Reviewer on the whole phase, gate below, `git tag phase-2`, `HANDOFF.md`. Stop.

---

## Edge cases

Besides those of each task:

| Situation | Expected | Proof |
|---|---|---|
| The owner hides an item while somebody looks at it | Next refresh: `item.gone`, no crash | `tests/e2e/changes.test.ts` |
| Price changed while the page is open | New price within 30 s, also on the button | `tests/e2e/changes.test.ts` |
| All times of the next 30 days are full or closed | `item.noDelivery`, no button. With pickup: its earliest time and the button | Unit, `tests/e2e/changes.test.ts` |
| Opened at 23:59:50, chosen at 00:00:10 Dubai time | Times are calculated again by the server | Unit, P3A-02 |
| Shop without any item, first day | Home shows `home.empty`, admin shows `admin.items.empty` | By hand with an empty database |
| Owner and staff signed in on the same browser | The newer sign-in counts | By hand |

## Security

| Threat | Protection | Proof |
|---|---|---|
| Opening admin pages or calling actions without right | `requireRole`, `teamAction` | P2C-02 |
| Guessing passwords | Limits of Better Auth in the database, only through `/api/auth` | Test in P2C-01 |
| Finding out who is in the team | The same answer and roughly the same time for known and unknown emails | Test |
| Harmful files | Owner only, size, decoded and written anew | P0-08, P2C-05 |
| Script in names and texts | React escapes, JSON-LD escaped, About text as plain text | Test in P2B-05, Biome forbids everything else (`noDangerouslySetInnerHtml`) |
| Changing other fields through the form (`mass assignment`) | zod schema names every field, unknown ones are dropped | Reviewer |

## Ready for many

Home: settings, items, most ordered (remembered). Item page: settings, items, extras, times, one count of bookings. **At most six queries per page, whatever the size of the database**, two more for a chocolate that is sold out, because its page names three others. **Counted on 2026-12-29:** home 4, about us 2, a legal page 1, list 5, editor 6, stock 5. One chocolate needs 8, because Next.js prepares its "not found" page, which names the others, with every request. Two short questions over six rows, so it stays. The count of bookings uses the index `(dueFrom)`, because it asks for all times of the coming days at once.

## Gate 2

On the client's phone: look around, find a gift for tomorrow, type a name. Then as the owner, also on the phone: change a price, replace one of five photos, move a box to another place, set the stock of one to 0. The shop shows each of them at once.

**Approved by the client on 2026-12-29, not tested by hand.** Every automated test is green and the reviewer did both rounds. The walk above is still to be done by the client.

## Traps

- `auth.api.*` on the server skips the limits of Better Auth. Sign-in and password forms use the browser client.
- A layout does not run again on every navigation. The role is checked in the page.
- After a change an action calls `refresh()` of `next/cache`: nothing is kept on the server, only the open page has to be read again. `revalidatePath` is not needed anywhere.
- Stage places are unique in the database: empty first, then set.
- `Intl.ListFormat` in Arabic writes the "و" itself. Do not build lists with commas: `joinWords` on the server. In the browser `listWords`, because some browsers join differently than the server and React then draws the page twice.
- Server Actions accept 1 MB. Files go through the Route Handler.
