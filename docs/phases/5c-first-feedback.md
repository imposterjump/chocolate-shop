# Phase 5C: The first feedback

**Goal:** what stood in the client's way when they used the shop for the first time is gone, on the phone first. The look stays. What changes are ways, words, and the admin.
**Read first:** [FEEDBACK](../FEEDBACK.md), their words and what they decided. Then [the report of the independent agent](../feedback/2026-12-30.md): it has for every point the cause, the solution, what was compared, the texts in both languages, the files, the tests, and a drawing. **Each task below names its parts. They are the instruction, this file says the order and what the client decided differently.**

**Contents:** [Decided by the client](#decided-by-the-client) · [Tasks](#tasks) · [Edge cases](#edge-cases) · [Security](#security) · [Ready for many](#ready-for-many) · [Gate 5C](#gate-5c) · [Traps](#traps)

---

## Decided by the client

On 2026-12-30, after reading the report. **Where the report says something else, this counts.**

| | Decision | Changes in the report |
|--:|---|---|
| 1 | **Nobody is asked on arrival.** "Sign in" stands at the top of the first page, on the phone too, and opens the choice of Google, Apple or guest. Whoever does not press it is a guest | Gap 21 wanted it in the menu, in My orders and at the checkout only. It stands there as well |
| 2 | **The dashboard in cream cards:** the third picture in [sheet-d-dash-looks](../feedback/2026-12-30/sheet-d-dash-looks.webp) | Point 1 advised open areas. The cards keep different sizes, no frame, no shadow, square corners |
| 3 | **"Shop" «تسوّق»** in the menu and in the header | – |
| 4 | **Invented contact data for now:** +971 4 000 0000 for phone and WhatsApp, which cannot belong to anybody, and `hello@example.com`. **The real ones have to be there before opening** ([P7-05](7-go-live.md#p7-05--name-items-photos-legal-texts)), the owner types them into the settings | – |
| 5 | **Everything else as the report recommends**, its own finds (21 to 31) included, and also where it says no: no search in short lists (2), no boxes added to an order (30), no address kept on the phone of a guest (31) | – |

---

## Tasks

The order is that of the report: first what a customer on a phone feels, then what support needs, then the rest of the admin. **After P5C-05 the client gets the copy for their phone again**, the whole side of the customer is ready then. The admin follows in the same copy.

### P5C-01 · Light first, four seconds, a clearer line

**Report:** [6](../feedback/2026-12-30.md#6-light-mode-first), [20](../feedback/2026-12-30.md#20-the-clock-of-the-boxes). **Files:** `components/providers.tsx`, `[locale]/layout.tsx`, `global-error.tsx`, `boxes.css`, `scripts/pages.mjs`

1. Light at the first visit, in shop and admin, whatever the device says. Dark after one press, for good.
2. The clock of the boxes runs 4 seconds instead of 6.5. The movement itself keeps its speed.
3. The line that runs is 3 px, those that wait 1 px.

**Tests:** a device set to dark opens the light shop · the choice stays after a reload, in the other language and in the admin · the test of the clock with the new number. **Every test that chose dark through the device chooses it like a visitor now,** see the traps.
**Commit:** `P5C-01 light first, four seconds for each box (FR-LNG-04, FR-HOM-02)`

### P5C-02 · Header: arrow, bag, "Sign in"

**Report:** [3](../feedback/2026-12-30.md#3-a-way-back), [12](../feedback/2026-12-30.md#12-the-number-on-the-cart). **Files:** `components/shop/header.tsx`, `components/shop/cart/cart-link.tsx`, `components/ui/back.tsx`, `focus-on-change.tsx`, `header.css`, `components/admin/sidebar.tsx`

1. **An arrow** at the start of the header on every phone page except the first, on wide screens on a chocolate and in the cart. It leads to the page one came from, at the same place. Nothing there: to all chocolates. Never back into the checkout. In the admin it leads from one order, client or chocolate to its list.
2. **A drawn bag** with the number in it, nothing in it when the cart is empty. Wide screens write "Cart" before it. Screen readers hear "Cart, 2 items". In the admin "Orders 5" becomes "5 new".
3. **"Sign in" at the top** of the first page of the phone, for everybody who is not signed in. Wide screens have it on every page. It opens `/sign-in` with Google, Apple and "Continue as guest". Signed in: the first name stands in its place on wide screens, on phones in the menu.

**Tests:** from a list to a chocolate and back, to the same place · a link from outside, then the arrow · cart after the checkout, no circle · both languages · what a screen reader hears · nothing overlaps at 320 and 360 px, with 3 digits in the bag.
**Commit:** `P5C-02 a way back, a bag that counts, sign in at the top (FR-LNG-08, FR-CRT-11, FR-ENT-01)`

### P5C-03 · The menu, the words, somebody to call

**Report:** [5](../feedback/2026-12-30.md#5-the-menu-on-the-phone), [15](../feedback/2026-12-30.md#15-the-word-for-chocolates), gap 22 in [C](../feedback/2026-12-30.md#c-similar-gaps). **Files:** `components/shop/{phone-menu,menu-button,footer}.tsx`, `components/shop/order/{help,contact}.tsx`, `components/ui/switch.tsx`, `frame.css`, `scripts/ensure-owner.ts`

1. **A plain list from the top** on paper, 48 px a row: Shop · My orders · About us · Sign in or the first name · WhatsApp and Call us · the other language · Dark mode · Movement, the last two with the square switch. The page stays visible below. A tap outside, "Close" and Escape close it, a switch does not.
2. "Chocolates" becomes "Shop" «تسوّق», "Find my order" becomes "My orders" «طلباتي», in menu, header and footer. The title of the page stays "Our chocolates".
3. **"Call us" and WhatsApp** in the menu, in the footer and on every order from the beginning, on wide screens the number itself. On an order, below the status, "Need to change something?" jumps to it.
4. The invented contact data of the sample shop become +971 4 000 0000.

**Tests:** keyboard and screen reader stay inside the open menu · Escape gives the focus back · each switch works and leaves the menu open · fits at 360 × 600 · a shop without WhatsApp.
**Commit:** `P5C-03 the menu is a list, and somebody to call (FR-LNG-07, FR-ORD-05, 09)`

### P5C-04 · The Shop page, and the first page shows each chocolate once

**Report:** [17](../feedback/2026-12-30.md#17-plus-and-minus-in-the-list), [18](../feedback/2026-12-30.md#18-the-first-page-no-longer-shows-everything-twice), [4](../feedback/2026-12-30.md#4-continue-shopping), gap 23. **Files:** `(shop)/shop/page.tsx`, `components/shop/list/`, `shop.css`, `components/shop/grid.tsx`, `components/shop/cart/cart.tsx`, `next.config.ts`

1. **`/shop` is a page of its own:** a list like a printed card, one row for each chocolate, one column on phones, two on wide screens. "Add" becomes − 1 +, the plus where "Add" stood. The rest of the row opens the chocolate.
2. Plus adds a plain box, minus takes only plain ones away. **A box with a name, a ribbon or a card is never removed from here.** The limits are those of the cart, the reason is said.
3. On phones, as soon as something is in the cart, the bar at the lower edge: total, "1 more item and delivery is free", "See cart".
4. **First page:** below the stage "More chocolates" with those that are not among the four, two at most, then "See all chocolates".
5. **Cart:** "Continue shopping" below "Checkout" leads to `/shop`. "Close" goes, the arrow does the same. One line names what all items in it contain: "Contains milk, soy and nuts."

**Tests:** add, take away, back at zero · a personalised box stays · last box in stock · sold out while the page is open · shop paused · two tabs · tapping fast · offline · keyboard and "Add The Rose Box" for screen readers · all six on the stage or nothing left: only the button · four rows of the cart stay visible at 390 × 664.
**Commit:** `P5C-04 a shop page with plus and minus (FR-LST-01 to 03, FR-HOM-04, FR-CRT-01, 10)`

### P5C-05 · My orders, and the boxes always stay

**Report:** [14](../feedback/2026-12-30.md#14-the-boxes-stay), [16](../feedback/2026-12-30.md#16-my-orders), gaps 21 and 27. **Files:** `(shop)/page.tsx`, `(shop)/orders/page.tsx`, `queries/orders.ts`, `actions/{checkout,order}.ts`, `components/shop/order/`, `lib/entry.ts`

1. **The first page always shows the boxes.** `Running`, `Welcome`, `WelcomeBack` and the cookies `greeted` and `entry` go. On phones, only for somebody who has ordered: one quiet row on top of the glass, "My orders" and what is most useful now (table in the report). When all have arrived: "Repeat last order".
2. **`/orders`**, for guests too: the running ones on top, earlier ones below with "Order it again", then "Ordered on another device?" with the two fields that exist, then the reason to sign in, then help. Signed in, the account answers under the same name. `/track` leads there.
3. **A phone remembers its last ten orders** for 90 days, in one cookie that JavaScript cannot read. "Forget these orders" and signing out clear it. An order that was only opened by its link does not join.
4. A sign-in that fails comes back to `/sign-in`.

**Tests:** two orders as a guest, both there · never somebody else's order · eleven orders, the oldest falls out · a broken cookie · signing out · order cancelled, late, unpaid, picked up · the boxes with and without the row.
**Commit:** `P5C-05 my orders, and the boxes always stay (FR-HOM-01, 08, FR-ENT-01, 02, FR-ORD-04, FR-ACC-01)`

### P5C-06 · One order, for the person who answers the phone

**Report:** [9](../feedback/2026-12-30.md#9-the-team-cancels-an-order), gaps 26 and 28. **Files:** `components/admin/orders/{cancel,details,change-status}.tsx`, `services/details.ts`

1. **"Cancel order" is a button of its own**, for owner and staff, as long as the order is neither delivered nor cancelled. It asks once, says what happens to stock and money, "Tell the customer" is ticked. "Cancelled" leaves the list of "Change status", so there is one way.
2. **Only the owner gives card money back.** Staff read "The customer has paid. The owner gives the money back."
3. "All orders of this client" beside the name, for staff too. By the id of the client, never by a phone number in the address.
4. On top "Placed 28 December, 2 pm", the email beside the phone number, and the history names what was changed: address, phone, time, branch. Names of fields only, never the old values.

**Tests:** as owner and as staff · paid by card · on its way · a colleague was faster · delivered: no such button · stock is back · the customer hears of it, or does not.
**Commit:** `P5C-06 cancel an order for a caller (FR-AOR-02, 04, 12, 13)`

### P5C-07 · The list of orders: find, sort, filter

**Report:** [8](../feedback/2026-12-30.md#8-the-orders-dates-sorting-filters-search), [2](../feedback/2026-12-30.md#2-sort-search-and-filter-in-every-table), gap 24. **Files:** `components/admin/orders/list.tsx`, `components/admin/{find,table}.tsx`, `queries/order-desk.ts`, `lib/order-desk.ts`, one small migration

1. The order of today stays the beginning: what has to be made next.
2. **Columns placed and delivered.** A tap on a heading sorts, a second one turns it round. On phones "Sort and filter".
3. **Search with its name and a lens:** every word in any order, in number, name, phone, email, area and address. It says how many it found, page by page. "Show all" leads back.
4. Filters for the date (due or placed, in the steps of the dashboard) and for the place. Everything stands in the address, so that Back keeps it and the dashboard can link to it. No personal data in the address except what somebody has typed into the search.

**Tests:** every sort in both directions · every filter, alone and together · two words in both orders · more than 50 results · nothing found · `EXPLAIN` on 50,000 orders.
**Commit:** `P5C-07 orders can be found, sorted and filtered (FR-AOR-01)`

### P5C-08 · The admin in the look of the shop, "You and this device"

**Report:** [7](../feedback/2026-12-30.md#7-the-admin-looks-like-the-shop), [13](../feedback/2026-12-30.md#13-only-admin-pages-in-the-sidebar). **Files:** `admin.css`, `components/admin/{frame,pages}.tsx`, `(panel)/settings/me/page.tsx`, `components/admin/orders/arrivals.tsx`

1. The sidebar and, on phones, the header carry the chocolate of the shop as a **still** picture, one for each mode. Titles in the letters of the shop, photos of the chocolates in the lists. **Tables, forms and numbers stay on plain white, nothing moves.**
2. The menu on phones is the list of P5C-03. The sign-in of the team: one slab of glass on the chocolate.
3. **`/admin/settings/me`, for the whole team:** language, dark mode, sound for new orders, notifications of this device, "Open the shop", name, "Sign out". The sidebar holds only pages of the admin. The settings of the shop stay with the owner.

**Tests:** staff reach `me` and nothing else of the settings · the sound still wakes up on the orders · contrast of every word on the picture, both modes · 1280 px with an open order beside the list.
**Commit:** `P5C-08 the admin belongs to the shop (NFR-UX-02, FR-ADM-02, 06)`

### P5C-09 · The dashboard in cream cards

**Report:** [1](../feedback/2026-12-30.md#1-the-admin-opens-on-a-dashboard), gap 25. **Skill:** `dataviz`. **Files:** `components/admin/dashboard/`, `queries/reports.ts`, `lib/{chart,limits,order-desk}.ts`, `dashboard.css`, `chart.css`

1. Today · 7 days · 30 days · 90 days · All. It opens on 7 days.
2. Cream cards of different sizes on white, as in the drawing: **sales**, compared with the time before · **orders**, how many of them cancelled · **average order** · **clients**.
3. **Orders by status** as one bar in pieces, the darker the further. **Sales** by hour, day or month. **Sold, and what is left**: the six with photo, bar and stock.
4. "Needs attention" begins with late orders.
5. Everything that is a number leads to the list behind it.
6. New pictures grow in half a second, new rows fade in, nothing with reduced motion. The bars get square tops.

**Tests:** every period · nothing sold before · the first day · the numbers of the cards and of the lists they lead to are the same · colours and contrast by program in both modes.
**Commit:** `P5C-09 dashboard in cream cards (FR-ADB-01 to 06)`

### P5C-10 · Clients: sorting, both contacts

**Report:** gap 29. **Files:** `queries/clients.ts`, `(panel)/clients/page.tsx`. Sort by last order, orders and spent, as in P5C-07. Phone and email both.
**Commit:** `P5C-10 clients can be sorted (FR-ACL-01)`

### P5C-11 · Loops and the three walks

1. The three walks of [the report, 19](../feedback/2026-12-30.md#19-the-whole-journey-step-by-step) once more, in the running shop, with counted taps: somebody new with a link, somebody who buys every week, somebody who only wants to know where the order is. Then a caller at support.
2. Loops 1 to 3 over every page that changed, [UX-LOOPS](../design/UX-LOOPS.md). Loop 2 by somebody with fresh eyes.
3. Every point of [FEEDBACK](../FEEDBACK.md) is looked at again: is it what they asked for?

**Commit:** `P5C-11 loops after the first feedback (NFR-UX-03, 04, 06)`

### P5C-12 · Review, the copy for their phone, hand over

*"Review phase 5C, round 1. The phase before is tagged phase-5."*, two rounds. Every browser test, `test:layout`, `test:glass`, `npm run check`. HANDOFF, PROGRESS, the state in the working rules. Tag `phase-5c`, push. Then `npm run phone` in the newest state and a message to the client with the addresses, on their phone.

---

## Edge cases

| Case | What happens |
|---|---|
| Somebody opens a chocolate from a link and presses the arrow | All chocolates |
| The arrow in the cart after coming back from the checkout | Not into the checkout again |
| 1, 12 and 120 items in the bag | The bag gets wider, the number never smaller |
| "Minus" on a chocolate of which only a personalised box is in the cart | Pale, the cart is the place for it |
| The same chocolate plain and personalised in the cart | The row shows the sum, minus takes the plain ones |
| Sold out, or the shop is paused, while the list is open | The word instead of the button, or one sentence above the list. What is in the cart stays |
| All chocolates turn on the stage, or only one is left | Only "See all chocolates", or its tile and the field that leads to all |
| Two running orders | The quiet row names the one that comes next, My orders shows both |
| An order forgotten by the team | The quiet row says "Being prepared", My orders apologises, the dashboard names it |
| Eleven orders as a guest | The oldest falls out of the cookie, it can still be found by number and email |
| A phone that others hold too | "Forget these orders" |
| Signed in on a phone that remembers orders of a guest | The account shows both, a running order must not disappear. Signing out clears the phone, then one of them with another email is found again with its number |
| A paid card order is cancelled by staff | The owner reads it under "Needs attention" until the money is given back |
| Two people cancel the same order | The second one reads what the first one did |
| A filter that fits nothing | "No orders fit.", with "Show all" |
| A period without sales, or nothing before it | No comparison, no bar, a sentence |
| A device set to dark at the first visit | Light |

## Security

- The tokens of the orders stay in a cookie that JavaScript cannot read. Never in a log, and in a page only where a link to the order or "Order it again" needs one.
- "My orders" asks the database by those tokens or by the client who is signed in, never by a number from the address.
- Staff: cancelling, all orders of one client and `/admin/settings/me`. Not the list of clients, not sales, not the settings of the shop. The access test gets every new page and action.
- The name of a field in the history, never its old value.

## Ready for many

- Every new sort and filter is looked at with `EXPLAIN` on 50,000 orders, under 100 ms.
- The first page asks the database for at most the ten orders of the cookie, in one question, or two when none of them is still to come, and for nothing when there is no cookie.
- The list of all chocolates comes finished from the server, only the numbers of the cart follow.

## Gate 5C

The client opens the shop on their phone. The boxes stand there, "Sign in" at the top. They open the Shop, add three boxes without opening one, go back with the arrow, order as a guest, and find the order under "My orders". On the laptop they open the dashboard, tap on "Cancelled", find an order by the name of the client, sort by date and cancel one.

## Traps

- **The tests choose dark mode through the device** (`colorScheme`). With light as the default they would test light twice and stay green. They have to set `localStorage.theme`.
- A browser plays a sound only after somebody has touched the page. The switch moves to another page, the waking up has to stay on the orders.
- The glass on the first page grows by 40 px with the quiet row. Test the boxes with and without it at 360 × 600.
- `/#all` stands in nine links and seven test files.
- Not one of the drawings is finished code, and their numbers are invented. Two of them stage something, the report says which.
