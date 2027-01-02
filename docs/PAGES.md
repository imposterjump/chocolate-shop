# Pages

What every page contains, in which order, and how it behaves when something is missing or goes wrong. How things look is in [DESIGN.md](DESIGN.md). IDs refer to [REQUIREMENTS.md](REQUIREMENTS.md).

**Read before building a page:** its section here, [Rules for every page](#1-rules-for-every-page), and its scene in [design/preview.html](design/preview.html), on a phone size first. This file decides what is on a page, the preview how it looks and moves.

**All words already exist** in `messages/en` and `messages/ar`. Names in `code` below are keys in these files. If a text is missing, write it in both languages in the same tone, see [How we write](#how-we-write).

**Contents:** [1 Rules for every page](#1-rules-for-every-page) · [2 Map](#2-map) · [3 Shop](#3-shop) · [4 Admin](#4-admin) · [5 Emails and notifications](#5-emails-and-notifications) · [Words we use](#words-we-use) · [Not in the preview](#not-in-the-preview)

> **The look will change after Phase 7,** the owner does not like it (2027-01-02, [HANDOFF](HANDOFF.md#the-look-will-change)). Until a new one is approved, this one stays exactly as it is. What is on a page and how it behaves, this file, stays valid.

> **State of the design.** The client approved the look on 2026-12-28: the bright version is light mode, the earlier one is dark mode. All pages below **will be developed**. The client also said that *"there is still some things that will need to be removed"*. So: when in doubt between showing and leaving out, leave out, and never add a block that is not in this file.

> **What the preview no longer shows.** On 2026-12-30 the client used the shop for the first time. First page, header, menu, all chocolates, cart, "My orders", the account and most of the admin changed in [Phase 5C](phases/5c-first-feedback.md). For them this file and the shop itself are the target, [the drawings of the report](feedback/2026-12-30.md#i-pictures) show where they came from.

---

## 1. Rules for every page

**Every page has these states, designed and tested** (`NFR-UX-07`):

| State | Rule |
|---|---|
| Loading | From page to page the old one stays and a thin line runs through what was pressed. Parts that come later on a page (charts, search): shapes of the exact final size with one line of light. Nothing jumps when the content arrives. Never a spinner in the middle of a page |
| Empty | One display line, one sentence, one action |
| Error | What happened, what is safe, what to do now. With "Try again" |
| Long texts | Names of 60 characters, Arabic with vowel marks, prices with decimals |
| No photo | The item's own ground as a still gradient, "No photo yet" |
| Slow or no connection | Buttons show progress, nothing typed is lost, `common.offline` |
| Reduced motion, movement stopped, no WebGL | Complete and beautiful without movement |

**On a phone, before anything is scrolled** (`NFR-UX-08`, measured at 390 × 664 and 360 × 600):

| Page | Visible at once | In the bar at the lower edge |
|---|---|---|
| Sign in | The box, one sentence, the ways to sign in, the first one as the strong button | none, "Continue as guest" is a quiet link below them |
| Home | Name, sentence, box, the four lines | Price, **See it** |
| One chocolate | Chocolate, name, sentence, **15 pieces with the price, and how long it takes** | Quantity, **Add to cart 165** |
| Shop | What a box holds and the earliest delivery, **three chocolates and the next one** | Total, that it is with delivery and from when that is free, **See cart**, as soon as something is in it |
| Cart | Way to free delivery, **four lines**, what it contains | Total with delivery, **Checkout**, "Continue shopping" |
| Checkout | "2 boxes, Show", a code of one's own that fits, the first question with its answer | Total, **Place order** |
| Card | Total, number, date, code | Total, **Pay** |
| Order | Chocolate, what happens and when, the four steps, **Tell me when it leaves** | none |
| Dashboard (owner) | The sales of the last 7 days and how they have changed, orders, clients, the average, and that something needs attention | none |

**Titles.** Page name first, then the shop: "The Rose Box · LAYL". Home: the shop first, then `home.metaTitle`. One `h1` per page.

**Focus.** After a page change the focus goes to the `h1`. After an error it goes to the first wrong field. After something closes it returns to where it came from.

**What a press opens comes into sight.** "Make it a gift", "Greeting card" with its words, "Choose a day and time", "Someone else will receive it": when what they open would lie behind the bar, the pressed row glides up to the header and the rest follows it, at once for whoever wants no movement. Nothing moves if all of it is in sight already. A gift that is opened from the cart is in sight in the same way.

**Header.** Start: Shop, My orders, About us, and in the margin before them, on every page but the first, an arrow back, so that the menu always has the same place. Middle: wordmark. End: the other language, "Sign in" or the first name, "Cart" and a drawn bag with the number of boxes in it. **Phones:** arrow back, menu, wordmark, bag. The first page has no arrow, so it has room for the other language and "Sign in" (below 360 px the language is only in the menu). While the menu is open, both stand only there. The arrow leads to where one came from, at the same place, otherwise to all chocolates, never back into the checkout. On phones the header leaves while reading on and returns with the first move upwards. Checkout: only "Back to cart" and the wordmark. Card: only "Change order" and the wordmark.

**Phone menu.** A plain list that hangs from the header, on paper, one row below the other: Shop, My orders, About us, "Sign in" or the first name, WhatsApp and "Call us" side by side, the other language, "Dark mode" and "Movement" with a switch each. The page stays visible below. A tap beside it, Escape, "Close" and the Back button of Android close it, a switch does not. The scene `home&nav=1` of the preview shows the old one, which filled the whole screen ([UX-LOOPS](design/UX-LOOPS.md#chocolate-loops-i-j-and-k--2026-12-27--design-preview)).

**Footer.** Wordmark · About us, My orders, "Sign in" for whoever is not, WhatsApp, "Call us" (on wide screens the number itself, nobody can press a call there), Refunds, Privacy, Terms · language, light or dark, "Stop the movement" · licence and tax number in small text once they exist. Checkout and card page: only Refunds, Privacy, Terms.

**Inside Instagram, TikTok or Facebook** Google refuses to sign in. The page recognises these apps (`FR-ENT-08`): guest first, and instead of the Google button `home.welcome.inApp` with "Copy link".

**Freshness.** Prices and stock are read on every visit. While they are visible, these pages refresh every 30 seconds: the first page, all chocolates, one chocolate, My orders with an order on its way, the page of such an order, and the dashboard. The orders of the admin every 11 seconds.

---

## 2. Map

All addresses start with the language: `/en/...` or `/ar/...`.

| Address | Page | Who | Preview scene | Built in |
|---|---|---|---|:-:|
| `/` | Home: boxes, the other chocolates | all | `home` | 1, 2B, 5C |
| `/shop/[slug]` | One chocolate | all | `item&id=rose` | 1, 2B |
| `/shop` | All chocolates | all | [drawn](feedback/2026-12-30/sheet-f-list.webp) | 5C |
| `/cart` | Cart | all | `cart`, `cart&full=1`, `cart&pane=empty` | 3B |
| `/checkout` | Checkout | all | `checkout`, `checkout&gift=1` | 3B |
| `/checkout/pay/[token]` | Card, demonstration | link | `pay` | 3B |
| `/orders/[token]` | Order, receipt | link | `order`, `order&pane=prep` | 3B |
| `/orders` | My orders of this device, and the way to any other one | all | [drawn](feedback/2026-12-30/sheet-g-orders.webp), `find` | 3B, 5C |
| `/sign-in` | Sign in | all | `home&pane=first` | 4A |
| `/account` | My orders, codes, details | customer | `account` | 4A |
| `/about` | About us, delivery and pickup | all | `about` | 2B |
| `/refunds` `/privacy` `/terms` | Legal texts | all | like `about` | 2B |
| `/style` | All parts of the design, not in production | team | `states` | 1 |
| `/admin/login` `/forgot` `/reset` | Sign-in of the team | team | `login` | 2C |
| `/admin` | Dashboard | owner | [drawn](feedback/2026-12-30/sheet-d-dash-looks.webp), the third | 5A, 5C |
| `/admin/orders` | Orders | owner, staff | `orders` | 4B |
| `/admin/orders/[number]` | One order | owner, staff | `orders&pane=open` | 4B |
| `/admin/orders/prepare` | What to make today | owner, staff | | 4B |
| `/admin/clients` `/[id]` | Clients | owner | `clients` | 4B |
| `/admin/stock` | Stock | owner, staff | `stock` | 2C |
| `/admin/items` `/new` `/[id]` | Chocolates | owner | `items`, `editor` | 2C |
| `/admin/codes` `/new` `/[id]` | Discount codes | owner | `codes` | 3C |
| `/admin/settings` `/team` | Settings: the shop, the team | owner | `settings` | 3C, 5B, 5C |
| `/admin/settings/me` | Settings: you and this device | owner, staff | [drawn](feedback/2026-12-30/sheet-d-settings.webp) | 5C |

---

## 3. Shop

### 3.1 Home · `/`
**For:** falling in love with one box, then the way to all of them. **Main action:** See it. **IDs:** `FR-HOM-01` to `08`.

**The stage always shows the boxes:** name and one sentence on top, the box, the shelf with one line per box, the pause button, the price, **See it**. They take turns, how that works: [DESIGN 5, "The turn"](DESIGN.md#the-turn-of-the-boxes). No order, no greeting and no question stands in front of them.

**On phones, only for somebody who has ordered before,** one quiet row on top of the glass. It begins with the link **My orders**, and ends with what is most useful now. Neither a name nor a number, somebody else may be looking. On wide screens "My orders" stands in the header, and a phone on its side has no room for the row.

| Of all orders of this account or this device | The end of the row |
|---|---|
| The next one is received or being prepared | "Arrives tomorrow", "Arrives on Monday, 4 Jan", "Pickup today" |
| It is on its way, or ready at the branch | "On the way", "Ready for you" |
| Its payment is missing | "One step left: payment" |
| Its time has passed | "Being prepared". Never a time that is over, and the apology stands in My orders |
| All have arrived | **Repeat last order**, which fills the cart. The cart names what is not there any more. Nothing of it is left: the row says so |
| All were cancelled, or there is none | No row |

**Then on paper**, and nothing else:

1. **More chocolates.** Those that are not among the four boxes, two at most, first those that can be bought: nothing stands on this page twice. Below them "See all chocolates" as a button, on wide screens as the last of three fields. One is left: its tile and the field, no button. None: only the button.
2. **From our kitchen to your door.** "Every box holds 15 pieces. We pack it for you and bring it to your door in Dubai, Sharjah and Ajman." "Delivery costs 30. With 4 boxes or more it is free." "You can also pick up your order at a branch, without a fee." The last sentence only when pickup is offered. Names, fee and number come from the settings, `home.who.*`. Link "About us".

| State | Shows |
|---|---|
| One to three boxes on the stage | As many lines as boxes. One box: no lines, no pause button |
| No item has a place | The first two items whose cover has no background |
| No photo without background at all | The first item's ground as a still gradient, name and price |
| A box sells out while the page is open | It leaves the round with the next refresh, never in the middle of a turn |
| All sold out | The boxes stay, "Sold out" instead of the price, "See it" stays |
| Nothing for sale at all | `home.empty` with the contact link instead of the tiles |
| Orders paused | `home.paused` as one line above the tiles |
| Rule changed to "free from 1 box" or fee 0 | `home.who.free` |

### 3.2 A tile, and the Shop page · `/shop`
**A tile** stands on the first page and wherever others are offered. Photo on tile colour, name, price. Old price struck through. One note by `BR-19`: "New" and "Most ordered" at the top, "Only 3 boxes left" under the price, "Sold out" instead of the price. The whole tile is the link. When it is reached, its ground flows. **Sold out:** faded photo, stays in its place, opens all the same. **No photo:** still gradient of its ground.

**The Shop page.** **For:** seeing all of them with their prices, and filling the cart without opening one. **Main action:** Add. **IDs:** `FR-LST-01` to `03`.

"Our chocolates", and one sentence that holds for all: "Every box holds 15 pieces. The earliest delivery is tomorrow between 4 pm and 7 pm." Then one row for each, like a printed card, in the order of `BR-18`, on wide screens two beside each other: the photo on the ground of its chocolate, the name, one sentence, one note by `BR-19`, the price. At its end "Add", which becomes minus, how many, plus. **The plus stands where "Add" stood.** The rest of the row opens the chocolate. At the end: "Open a chocolate to see it closer or to make it a gift."

On phones, as soon as something is in the cart, the bar at the lower edge: the total, below it "with delivery, free from 4 boxes" or "Delivery is free", **See cart**. Wide screens have the bag in the header.

| State | Shows |
|---|---|
| Something of it is in the cart | How many boxes of it, with a name or without. Plus adds a plain one, minus takes a plain one away |
| Only boxes with a name, a ribbon or a card are left of it | The minus stays where it is and turns pale: these leave only in the cart |
| All that are left, or 50 | The plus turns pale, below it "Only 3 boxes left" or `cart.limit` |
| 30 different lines already | `item.full` |
| Sold out | "Sold out" instead of "Add", the photo fades, the row opens all the same |
| Sold out or fewer while the page is open | With the next refresh, at the latest after 30 seconds. What is in the cart stays there, and the cart says how it goes on |
| Orders paused | `home.paused` instead of the time, no "Add" |
| No time for a delivery | As on the page of a chocolate, `item.noDelivery` or `item.onlyPickup` |
| Nothing for sale at all | `home.empty` with the contact link |
| Without a connection | The cart fills all the same, the bar says `cart.offline` |

### 3.3 One chocolate · `/shop/[slug]`
**For:** choosing with full certainty about price, content and time. **Main action:** Add to cart. **IDs:** `FR-ITM-01` to `09`.

Stage with the piece and small pictures of all its photos (only when there is more than one; if they do not fit, the row scrolls sideways). On the slab, from top to bottom:

1. Name, one sentence.
2. **One row:** "A box of 15 pieces" and at the end the price, on offer with the old price struck through behind it. There is nothing to choose.
3. **How long it takes:** "Delivery takes at least 24 hours. The earliest is tomorrow between 4 pm and 7 pm." (`common.when.ahead`, `item.early`)
4. **Make it a gift**, closed, with one small line that says what is inside. Opened: where the item allows it the name on a chocolate plaque with the plaque beside the field (on narrow phones directly under it), "Gift ribbon" 10, "Greeting card" 8 which opens "What should the card say?".
5. One line: contents and shelf life.
6. Always visible at the lower edge: quantity and **Add to cart 175**.

Nothing below the stage except the footer. The browser's title and the picture for shared links belong to the item.

| State | Shows |
|---|---|
| Added | One ring runs through the liquid (0.9 s), then `/cart` opens with the same chocolate on its stage. It looks as if only the slab had changed |
| Card ticked, text empty | Allowed: an empty card is sent along, the slip says "Blank card" |
| Opened from the cart (`?line=<id>`) | Name, extras and quantity are filled in, "Make it a gift" is open if something in it is used. The button says "Save changes" and leads back to the cart |
| Only n boxes left | "Only 2 boxes left" under the row with the price, at or below the warning level |
| Sold out | "Sold out" instead of the price, `item.soldOut` instead of button and quantity, with up to three available items as small tiles |
| Quantity at the limit | "Only 2 boxes left" or `item.limit` above the bar as soon as it is reached. The plus stays where it is and turns pale |
| No time for a delivery possible at all | `item.noDelivery` with the phone number. If pickup is possible: `item.onlyPickup` with its earliest time instead, and the button stays |
| Orders are paused (`BR-27`) | `home.paused` instead of the time, no button. Sold out as well: no other items either |
| Hidden or removed item | `item.gone.*` with the grid of the others. Answer code 404 |

### 3.4 Cart · `/cart`
**For:** seeing at a glance what is in it and what it costs. **Main action:** Checkout. **IDs:** `FR-CRT-01` to `11`.

> The client: *"When I press on the cart, only 1 item appears and I have to scroll down for the other 4 … it's unnecessary to have the subtotal and delivery."* The items are the page. Whatever makes this list shorter is wrong.

Stage with the chocolate added last. The slab is as high as its content. On phones it stands at the lower edge, on wide screens it hangs under the header at the end side and is at most as high as the window.

1. "Your cart". The arrow in the header and Escape return to where one came from. Under the title one line: "2 more boxes and delivery is free", with a thin line that fills up.
2. One row per item, 56 px picture: **name | price** on top, **one line of details | quantity** below. Details: the name in chocolate, a card with its words, the other extras, separated by commas, nothing if there are none. They may take two lines, a card with words three, never more. Photo and name open the chocolate for changing, and below the details a small "Change" says so.
3. One line for all of them together, always in sight: "Contains milk, nuts and soy."
4. At the lower edge: **the total** and **Checkout**, below it "Continue shopping", which leads to all chocolates. The small words say what is in it: "Total with delivery", "Total with discount", "Total with delivery and discount". Only "Total" when delivery is free or pickup was chosen at the checkout.

| State | Shows |
|---|---|
| Empty | `cart.emptyTitle`, `cart.emptyText`, **See all chocolates** |
| Line removed | "The Evening Box removed. **Undo**" in its place, at the same height |
| Last line removed | The "Undo" stays, below it **See all chocolates**. No total, no Checkout |
| Less in stock | On the line: "Only 2 boxes left. **Take 2**" |
| All that are left, or 50 | The plus stops, and the line says why: "Only 2 boxes left." or `cart.limit` |
| Sold out, gone | On the line: "Sold out. **Continue without it**" |
| Price changed | On the line: `cart.problem.price`, once. The new price is remembered as seen |
| Checkout pressed with an open problem | `cart.problem.first` names the first line that has one. It scrolls into view and gets the focus |
| Offline | The lines stay, the total says `cart.offline` |
| Orders paused | `cart.paused` instead of Checkout |
| More than 50 boxes together | `cart.limit` instead of Checkout |
| Came from "Order it again" with something missing | `cart.leftOut` on top |

### 3.5 Checkout · `/checkout`
**For:** a few questions, no doubts. **Main action:** Place order. **IDs:** `FR-CHK-01` to `16`, `FR-DSC-01` to `05`.

Header with only "Back to cart" and the wordmark. Title. Signed out: one line `checkout.signIn`.

**The last look.** On phones one row under the title: small photos, "2 boxes", "Show". It opens all lines with extras and texts, and "Change" back to the cart. On wide screens the lines stand beside the form.

| Question | Fields |
|---|---|
| **Delivery or pickup?** | Two options, on phones as cells side by side: "Delivery" with its fee or "Free", "Pickup" with "Free". Delivery is preselected. Missing when the shop does not offer pickup |
| **When should it arrive?** For a pickup: **When will you pick it up?** | One sentence first: "Delivery takes at least 24 hours." (`common.when.ahead`, for a pickup `common.when.aheadPickup`). Then "The earliest time" with "tomorrow between 4 pm and 7 pm", preselected. "Choose a day and time" opens the days: the first five that come into question, "Another date" (calendar of one month), then the times. What cannot be chosen stays visible with one word: Full, Closed, Too soon |
| **Where should it go?** For a pickup: **Which branch?** | Emirate as cells, **Area**, **Street, building and flat**. "Add a note for the driver" opens one more field. For a pickup no field at all: the active branches as options, each with name, address and "Open the map", none preselected, and `checkout.where.bring`. With only one branch it stands there without a choice, under **Where to find us** |
| **Your details** | Name, Mobile, Email. "Someone else will receive it" opens their name and UAE mobile, not for a pickup |
| **Payment** | Cash on delivery (for a pickup "Cash at the branch"), Card. For someone else: card preselected, and with cash the note `checkout.how.cashOther` |

**Changing from delivery to pickup and back** changes the total at once and forgets nothing: address and recipient are there again. A time that was chosen stays if it is possible the other way too, otherwise the earliest one is selected.

**Your order** stands beside the form on wide screens and stays in view: lines, "I have a discount code", subtotal, discount, delivery (or "Pickup, Free"), total, **Place order**, "Prices include VAT.", "By ordering you accept our terms." On phones code and amounts are the last block, while **total and Place order stay in the bar** the whole time.

**A code of one's own that fits this cart** stands above the first question, for whoever is signed in and nowhere else: one line with what it does and "Use it", afterwards with the amount it takes off. A code that needs a larger order stands above the field and says so.

**Discount code:** the link opens a field and "Apply". After applying: the row "Discount" with "Remove", the link disappears. The focus goes to the row, not to "Remove".

**On phones** one field per row, the right keyboard for each, and names the browser understands ([DESIGN, Fields](DESIGN.md#fields)).

| State | Shows |
|---|---|
| A field is missing | The message under each empty field, the page moves to the first one, which gets the focus |
| Total changed meanwhile | `checkout.changed` with both totals above the button, which now says "Place order for 363" |
| An item sold out meanwhile | The line in the last look opens with "Only 2 boxes left. **Take 2**" or "Sold out. **Continue without it**", the new total at once |
| The time filled up | The times are shown again with `errors.SLOT_FULL` |
| The 24 hours are no longer reached, because the form was open for a while | The times are shown again with `errors.SLOT_TOO_SOON`, the next possible one is selected. Nothing typed is lost |
| Nothing can be delivered in the next 30 days | `item.noDelivery` at the times. If pickup is possible, it can be chosen above |
| No answer after pressing | `checkout.noAnswer`. The second press can never create a second order |
| Orders paused | No form: `errors.ORDERS_PAUSED` |
| Emirate switched off meanwhile | `errors.AREA_CLOSED` at the cells |
| The chosen branch was closed meanwhile | `errors.PICKUP_CLOSED` above the branches that are left, none is chosen. None is left: delivery is selected and the first question is gone |
| Three open cash orders | `errors.TOO_MANY_OPEN_ORDERS` at the payment. "call us" in it calls the number of the settings, on wide screens the number stands behind it |
| More than 50 boxes, past the cart | `errors.TOO_MANY_BOXES` above the button |
| Empty cart | Goes to `/cart` |

### 3.6 Card · `/checkout/pay/[token]`
**For:** paying without fear. **Main action:** Pay. **IDs:** `FR-PAY-02` to `06`.

1. "Demonstration. No real payment is made."
2. "Pay by card". "Order 481042. Your chocolates are held for you until 2:32 pm."
3. Card number, expiry, security code, name on the card. **All four are already filled in** (4242 4242 4242 4242, 12 / 30, 123, the name from the order).
4. "Pay in cash instead".
5. Total and **Pay**, on phones in the bar.

**Going back.** "Change order" and the browser's Back button do the same: the unpaid order is cancelled, its stock is free again, and the checkout is there with everything filled in. The cart was never emptied, so nothing is lost.

| State | Shows |
|---|---|
| Any other number | `checkout.pay.onlyTest` at the field. Nothing is sent |
| Declined (4000 0000 0000 0002) | `checkout.pay.declined`, **Try another card**, and "Pay in cash instead" comes into sight |
| Cash instead | The same order becomes a cash order and the order page opens. Three open cash orders already: `errors.TOO_MANY_OPEN_ORDERS` |
| Time is over | `checkout.pay.over`, **Back to cart**, which is still filled |
| Already paid | Goes to the order page |
| No answer after pressing | `checkout.pay.checking`. The page asks the server every 3 seconds and never sends the payment twice |

### 3.7 Order · `/orders/[token]`
**For:** relief, then knowing what happens. **Main action:** "Tell me when it leaves". **IDs:** `FR-ORD-01` to `08`, `FR-NTF-02`, `05`.

Stage with the first chocolate of the order. On the slab: "Order 481042" · "Thank you, Sara" (the first time) or the current state in words · the expected time · the four steps as thin lines (Received, Being prepared, On the way, Delivered) · **Tell me when it leaves**. For a pickup: "You can pick it up tomorrow between 4 pm and 7 pm" · Received, Being prepared, Ready for you, Picked up · **Tell me when it is ready**.

On paper: **Your order** with all lines, texts and amounts, "Print receipt" · **Delivering to** (for a pickup **Pick it up at**, with name and address of the chosen branch and "Open the map"), and how it is paid · **Need to change something?** with WhatsApp, "Call us" and "Cancel order", a line below the status leads there · for guests **Save this order to your account**.

**The cart is emptied here**, not when "Place order" is pressed: when the page shows the order that was placed from this cart and it no longer waits for payment. What was added to the cart since stays in it. Another, older order leaves the cart alone.

| State | Shows |
|---|---|
| Waiting for payment | `order.status.AWAITING_PAYMENT`, **Finish paying**, until when. If its time has passed and the gateway does not answer, so that it cannot be cancelled yet: `checkout.pay.over`, without the button |
| Being prepared or later | "Do you have a question?" with WhatsApp and "Call us" |
| The team moved the time | `order.timeChanged` |
| The time has passed (the **end** of the chosen time) and it is not delivered | `order.late` with WhatsApp and "Call us". Never the old time as if it were still coming |
| On the way, or ready for pickup | "Tell me when it leaves" disappears. A pickup that is ready is never called late: "Your chocolates are ready for you" stays |
| Delivered or picked up | "Enjoy them", **Order it again**, also for a guest. The same chocolates and words go into the cart, and the cart names what was left out |
| Cancelled | `order.status.CANCELLED`, and what happens with the money, or `order.nothingToPay`. **See all chocolates**. No "Delivering to" any more |
| Paid after the time was over and sold out since | `order.paidTooLate`. The team sees it under "Needs attention" |
| Too late to cancel | `errors.TOO_LATE` with the number |
| Notifications refused, or an iPhone | `order.notify.denied`, `order.notify.iphone`. Inside Instagram and similar apps nothing is asked or explained |
| Unknown link | `order.unknownTitle` with "My orders". Answer code 404 |

**Receipt:** `/orders/[token]?print=1`. One page, black on white, in both modes. "Tax Invoice" with tax number and VAT when the tax number is set, otherwise "Receipt" and no word about VAT, also for an older order that had some. **An order that waits for its payment or was cancelled has no receipt**, nobody shall hand in a sheet for something that never took place.

### 3.8 My orders, without an account · `/orders`
**For:** finding an order without looking for its number. Whoever is signed in is led to `/account`, which has the same name. Only the team is not: what they order in the shop, this device remembers. `/track`, its old address, leads here. **IDs:** `FR-ORD-04`, `FR-ACC-02`, `FR-ORD-09`.

1. **The orders that this device remembers,** as on the page of an account: the next one, further ones on their way, and "Earlier orders" with "Order it again".
2. "This device remembers these orders." and **Forget these orders**, which asks once.
3. **Ordered on another device?** Order number and email, **Find my order**. Folded when there are orders. What is found opens, and stands in the list from then on. One neutral answer for every wrong pair (`order.find.none`), and `order.find.missing` when one of the two is no order number or no email.
4. "Sign in with the same email and you see all your orders on every device." Here signing in has a reason.
5. "Cannot find it?" WhatsApp and the phone. 3 and 5 stand on the page of an account too, for whoever has ordered with another email.

| State | Shows |
|---|---|
| No order on this device | "No orders on this device yet.", and the two fields open at once |
| An order that was only opened by its link | Does not join. It may belong to somebody else |
| A card order that was given up or ran out of time, and nothing was ever paid | Is not in the list, nobody placed it. Its link still opens it. One that was paid too late, or got its money back, stays |
| Eleven orders | The oldest one falls out of the list, its link and its number still open it |

### 3.9 Sign in · `/sign-in`
The boxes with a slab in front of them, for "Sign in" in the header, in the menu, in My orders and at checkout. Whoever presses "Sign in" wants to: the first way there is, Google or else Apple, is the strong button, the second a quiet one, and "Continue as guest" a link below them. It returns to where the visitor came from (`?next=/checkout`, only addresses of our own). After an attempt that was cancelled, failed or took longer than ten minutes: `home.welcome.cancelled`. Inside Instagram and similar apps the order turns round, and the guest has the strong button. `FR-ENT-03` to `08`.

### 3.10 Account · `/account`
**For:** ordering again in seconds. One page, no tabs. **IDs:** `FR-ACC-01` to `05`.

1. **My orders.** The next order with its chocolate and "See order". Its headline is what one wants to know: "Arrives tomorrow between 4 pm and 7 pm", or how it stands once no time counts any more ("Your chocolates are on the way", "Your chocolates are ready for you"). Number and status are the small line below. Further orders on their way are rows with a link, so that four of them need little more than one screen. An order that was placed on this device as a guest stands here too, and any other one is found with its number and email, as on `/orders`.
2. **Earlier orders** as rows: date, items, total, "Order it again". 10 at a time, "Show older orders".
3. **Your codes**, only if there are any that still work: code, what it does, until when, "Use it". Afterwards the page says that it is ready in the checkout, with a link there, or to the chocolates if the cart is empty.
4. **Your details:** name, mobile, email, language of the emails, "Change". "Your address is taken from your last delivery." (the last one to themselves, never that of a gift) "Sign out", "Delete my account" with a dialog that says what is deleted and what must be kept.

| State | Shows |
|---|---|
| No orders yet | `account.empty`, `account.emptyText`, **See all chocolates** |
| Something from an old order is gone | The rest goes to the cart, and the cart names what was left out |
| Signed out | Goes to `/sign-in?next=/account` |

### 3.11 About us and legal pages
Plain text on paper, at most 65 characters wide. **About us:** the owner's text, then "Delivery" with five facts (places, order ahead, fee, free from, times) and "The box travels in a cool bag …", then, if it is offered, "Pickup" with every active branch, its address and "Open the map", then WhatsApp and phone. All facts come from the settings, so they can never contradict the checkout. **Refunds, Privacy, Terms:** texts in `info.*`, with a clear mark "Draft" outside production until the adviser's texts arrive (`NFR-LEG-02`).

### 3.12 Not found and errors
**Not found:** `common.notFound.*`, **See all chocolates**, "My orders". **Error:** `common.crash.*`, **Try again** (the thin line runs in it as long as it is trying); the title has the focus, because the page one was on is gone; WhatsApp stands in the footer right below. No technical words, only a short reference the team can look up in the logs.

---

## 4. Admin

**The shop around it, plain white where somebody reads or types.** On wide screens a sidebar with the pages of the admin and nothing else, on phones the header of the shop with its menu, the name and "5 new", which leads to the new orders. Both carry the chocolate of the shop as a still picture. The name leads to the first page of the admin, titles stand in the letters of the shop, and nothing moves. **Every page checks the role on the server.** Every page works on a phone: tables become blocks, the main button stays reachable, nothing important scrolls sideways. A list that can grow longer than one page can be searched and sorted, a short one stays as it is.

### 4.1 Sign in · `/admin/login`
One slab of glass on the still chocolate, as in the shop. Email, password, **Sign in**, "Forgot password?", the other language. "Forgot password" has a way back. One neutral message for every failure. Staff land on Orders, owners on the Dashboard. A customer who is signed in sees `admin.login.noAccess`. `FR-ADM-01`.

### 4.2 Dashboard · `/admin` · owner
**For:** knowing in ten seconds how things are. **IDs:** `FR-ADB-01` to `06`.

1. Title, and the period as links: today, 7, 30 or 90 days, all (`admin.dash.in`). It opens on 7 days, today is one of them. While the shop takes no orders a line between them says so (`admin.dash.paused`), with the way to the settings. Otherwise an owner forgets it.
2. **Four cream cards, the sales larger than the others:** sales ("105% more than in the 7 days before"), orders ("3 were cancelled"), average order, clients ("9 are new"). On phones the sales reach across, orders and clients stand side by side, the average is a slim line below them. The sales are compared with as many days before until the same time of the day, today with yesterday, and only when the shop had orders that early.
3. **Needs attention:** late orders first ("Order 946760 is late", "3 orders are late"), then low and sold-out items with "Add stock", payments to give back, failed emails, each with the way to its order. After eight lines the others fold. Missing when all is well. On phones directly below the numbers, on wide screens at the end, beside the chocolates.
4. **Orders by status:** one bar in pieces, the further an order is, the darker, a cancelled one is empty. Below it each with its name and number, together they are the number on the card. "Waiting for payment" only when there is one.
5. **Sales** per hour of today, per day, and from the 91st day on per month: one chart, "Show as table". The value of a bar for a finger, a mouse and the arrow keys. More than 31 days are weeks on a phone, "Sales per week".
6. **Sold and in stock:** all six items: photo, name, a bar with how many were sold, and how many are left, in `warn` from the warning level down. "Show as table": sold, in how many orders, sales. A line below says which sales these are (`admin.dash.topHint`): boxes and extras, before discounts and without delivery, so not the sum on top.

**Everything with a number leads to the list behind it:** a card and a status to those orders of the same days, a chocolate to its page, "Clients" to all of them, whoever ordered last on top.
**What counts as sales:** totals of all orders except waiting for payment and cancelled, by the time they were placed, Dubai time (`admin.dash.salesHint`).
**Nothing there:** the numbers show 0, the chart keeps its axes and says `admin.dash.empty` as long as nobody has ever ordered, otherwise `admin.dash.nothing`. No bar in pieces, no comparison.
**Movement:** while another time is on its way the cards step back softly, then its bars grow in half a second and its numbers come in. Nothing moves for whoever wants no movement.

### 4.3 Orders · `/admin/orders` · owner and staff
**For:** the next thing to do, and an answer for whoever calls. **IDs:** `FR-AOR-01` to `13`.

1. Title, "What to make", owner: "Export all": the file has every order, whatever is searched for.
2. **Finding.** Search with its name and a lens: number, name, phone, email, and also who receives it, area and address. Every word has to be somewhere, in any order, however it is typed: «ساره» finds «سارة», "jose" finds "José". **New words look among all orders:** they leave the open tab and the client, and keep days and place. Beside it **Date** (late · due today, tomorrow, in 7 days · placed today, in the last 7, 30, 90 days · delivered today, in the last 7, 30 days) and **Goes to** (an emirate, or a branch for a pickup). Whoever asks what is due plans a day, so what is cancelled or not paid is left out, unless that tab is open. What is chosen counts at once. On phones a line says how many there are and how they stand, and **"Sort and filter"** opens both and "Sort by" right below it, each with its name beside the field. Everything stands in the address, so "Back", a reload and a link keep it.
3. Tabs with plain numbers: All, New, Preparing, Out or ready, Done, Cancelled, and "Waiting for payment" only while an order does. The chosen one is always in sight, on a phone too. **The page opens on "All", with what has to be made on top:** new ones and those in preparation, the next due first. Then what is on its way, ready, or waits for its payment, then the finished ones, the newest first. The tabs work in a search and a filter too, without numbers then: they would count something else. The words beside the count say what stands on top: "those to make first" of all, "earliest due first" in a tab with open ones, "newest first" of what was looked for or is over, "last delivered first" of what was delivered on some days.
4. Table: **Due · To make · Order · Placed · Delivered · Total · Status**, 50 per page, each chocolate with its photo. A tap on Due, Placed, Delivered or Total sorts, the second one turns it round, the third leads back. What has not arrived stands below what has. A cancelled order says when, below its status. "Pickup" with the name of the branch, or the emirate, stands small under the number, and before the emirate who receives it, if that is somebody else: "for Lina Haddad, Dubai". On phones each order is a block beside its first photo: due time and status, what to make and the total, then number, name and place, and what has happened when. Beside an open order the list has less room: its rows are blocks as on a phone, on wider screens a table without "Placed" and "Delivered", and the whole table again where it fits.
5. From 1280 px the details open beside the list, and the row one has pressed stays where it is, although all rows become higher. **A cross at the end of their title and Escape take them away again:** the list is the one that was there, and the keyboard goes on in the row of this order. Escape first closes a question or a list of choices, and does nothing while words stand in the field one is in or in the note. Below 1280 px the details have their own page, with an arrow back to the list before the title. So have one client, one chocolate, one code and "What to make".

**Details, in the order of need:** number, client with **All orders of this client**, phone (tap to call, WhatsApp), email, due time, status and, when it is over, since when, then when it was placed · **the next step as one large button**, always in reach at the lower edge · the last note for the team · what to make, with the name in chocolate in large letters and in its own direction · address with map link and note for the driver, or "Pickup" with the name of the branch · amount to collect (`BR-29`; "Paid by card. Nothing to collect." otherwise) · "Edit details", "Cancel order", "Change status", "Print" · payment, emails with "Send again", history, note for the team.

| State | Shows |
|---|---|
| No orders | `admin.orders.empty` |
| After a search or a filter | "7 orders for “omar”, newest first" and **Show all**. With words and a tab, a day or a place it is **Search all orders**, and the words stay. While it looks, the old list stays and the thin line runs, new rows fade in |
| Nothing fits | `admin.orders.noneFit` and the same link |
| Its time is over | "late" in red beside the time, in the list and in the order: the same orders that the dashboard and the date "Late" name. A pickup that is ready waits for its customer and is only late when its day is over, an order that waits for its payment never is |
| A new order arrives | It appears in its place with a short mark, the list does not jump, the number in the sidebar changes |
| A colleague was faster | `errors.STATUS_CHANGED` and the current state. "Change status" and "Edit details" stay open with everything typed until somebody presses. Then they say it, and close if there is nothing left to save |
| A step was just made | The button for the next one rests for a moment, so that a second tap with a full hand does not send the order out as well. Also when a colleague made it, or the phone was asleep meanwhile. An order that was just opened never rests |
| A delivery is sent out on a day before it is due | One question, `admin.next.early`, with the time it is due, "Not yet" and "Send out", which rests for a moment too. A pickup may be ready early without a question |
| Going back a step | "Tell the customer" is ticked wherever there is something to tell, and missing where there is nothing. From "On the way" or "Delivered" (for a pickup "Ready for pickup" or "Picked up") it asks for the new time first. If the time stays the same, the page says that the customer hears nothing |
| Bringing back a cancelled order | Takes the items out of stock again. If something is gone: `errors.OUT_OF_STOCK`. Code and time are used again even if they are full by now, and the page says so |
| Taking on an order that waits for payment | `admin.change.unpaid` |
| "Change status" or "Edit details" with something missing | The button is never grey. It says what is missing, and goes to the first field that is wrong. The buttons of a long dialog stay in reach at its lower edge |
| **Cancelling, for somebody who calls** | A button of its own as long as the order is not over, for owner and staff. "Cancelled" is not in "Change status", so there is one way. It asks once and says where the box is by now (`admin.cancel.out`, `admin.cancel.ready`), that the chocolates go back into stock, and for a paid order who gives the money back: the staff read that the owner does it. "Tell the customer" is ticked, and closed with a line: the note below it is for the team, it stands in the history and is never sent |
| All orders of this client | The list with "7 orders of Omar Khalil, newest first" above it and **Show all**: the name of the client, whatever a single order says. The address holds the id of the client, never a name or a phone number. Tabs, filters and pages stay with this client, a search looks among all orders again. The staff have it too, the list of clients stays closed to them |
| Something was corrected | The history names what: address, phone, time, branch. Never what stood there before |

**What to make** `/admin/orders/prepare?day=2026-12-28`: per item the total number, then all names in chocolate with their order number. Made for printing.

**Slip** (print): number, due time, items, texts, recipient, address, note for the driver. Never the note of the team: the slip may lie beside a gift. No prices when someone else receives the order. If that person pays, one line only, "Collect in cash 353". For a pickup "Pickup" and the name of the branch in large letters instead of an address: the kitchen has to know where to bring it.

### 4.4 Stock · `/admin/stock` · owner and staff
**For:** all numbers on one page. Six rows and no word of explanation: picture, name, "Low", "Sold out" or "not in the shop", minus, number, plus. A changed row says what the number was, in the same place. **One bar with "3 unsaved changes", Discard, Save** for the whole page, and nothing of it is seen before a number has changed. It waits until no finger has touched the page for half a second: over a "+" that is pressed again and again, "Save" would get the next tap. Owner: "Export all". `FR-AST-01` to `04`.

| State | Shows |
|---|---|
| Orders came in while typing | The number is corrected by the difference, not overwritten: `admin.stock.corrected` in the row |
| No answer after saving | `admin.save.noAnswer` in the bar. Everything typed is still there, but fixed until "Save" got an answer: the same is sent again and never counts twice, also after "Back" or a reload. "Discard" shows what the shop has |
| "Back" while it is being saved | The next page says "Saved", or `admin.save.open` when it was refused or no answer came |
| Removed by the owner meanwhile | `admin.stock.removed` names it, the other numbers are saved |
| Left with "Back" | The next page says `admin.stock.lost`. The numbers are not kept |
| Not a number | `admin.edit.countBad` in the row, nothing is saved |

### 4.5 Clients · `/admin/clients` · owner
"214 clients, 18 of them new in the last 30 days." Table: name, phone and email, orders, spent, last order, 50 per page, "Export all". Whoever ordered last stands on top; a tap on Orders, Spent or Last order sorts as in 4.3, on phones "Sort by" does. The search looks like the one of the orders and answers "2 clients for “omar”" with **Show all**. Who has never ordered stands at the end when it goes by the last order, in both directions. A person who ordered as a guest and later signed in with the same email is one client. **One client:** contact, "Guest" or "Has an account", orders, codes with "Give a code". Each has "Take back", which asks once, until they have ordered with it. Then it says "Used". `FR-ACL-01` to `03`.

### 4.6 Chocolates · `/admin/items` · owner
**List:** photo, name, price, in stock, place on the landing page. "Add a chocolate", "Show removed chocolates" with "Restore". One line on top: `admin.items.text`.

**One item** `/admin/items/[id]`. **IDs:** `FR-AMN-01` to `11`.

| Block | Fields |
|---|---|
| Photos | Row of squares, "Add photos". Selected photo: Replace, Make it the cover, Move earlier, Move later, Remove, description in both languages. Under each: "Cover, no background", "No background", "Has its own background" |
| Price and stock | Price, old price, in stock, warn at. For a new chocolate below the names |
| Moving background | Four moving pictures: Chocolate, Raspberry, Pistachio, Saffron |
| Name and sentence | English and Arabic side by side, the Arabic field right-to-left |
| In the shop | Visible · place on the landing page (Not there, 1, 2, 3, 4, and where the box goes that stands there) · "A name can be written in chocolate" · Contains (seven checkboxes) · Best within (weeks) · web address |
| Figures | "84 sold so far, in 61 orders" (`admin.edit.figures`), beside the title. Missing until something was sold |

At the end of the page: "Remove this chocolate". One bar at the lower edge, not seen until something has changed: "2 unsaved changes", "Photo removed. Undo", Discard, **Save**. For a new chocolate "Save" stands there from the beginning. With nothing filled in it leads to the name: hidden, a chocolate can be saved half finished, but not empty. Leaving with changes asks first. "Back" cannot be asked about: the next page says that the changes wait, and they are there again when one returns. "Discard" can be undone. Without any other change a photo that was never saved goes without "Undo", because there is no bar.

| State | Shows |
|---|---|
| Something is missing for the shop | `admin.edit.missing` at the switch, `admin.edit.needed` at every empty field. It can be saved hidden |
| Cover has its own background | `admin.edit.landingNeedsCut` at the place, not an error |
| A file cannot be used | `admin.edit.photoBad` or `photoBig` below the photos. The others continue |
| A photo waited for more than a day before "Save" | It is taken out, `errors.PHOTOS_GONE` says so. Everything else stays typed, and the next Save goes through |
| A photo is lost on its way | "Not uploaded" below it, `admin.edit.photosLost` with "Try again" and "Remove". Save waits for the decision |
| Old price not above the price | `admin.edit.oldLower` |
| Stock changed meanwhile | Corrected by the difference, as on the stock page |
| Saved elsewhere meanwhile | `errors.CHANGED_MEANWHILE` with "Look at it" (opens the saved version in a new tab) and "Save anyway". Fields one has not touched show the newer version, beside the stock stands what the shop has now |
| Signed out meanwhile | The reason in the bar, with "Sign in" in a new tab. Everything typed is still there |
| No answer after saving | `admin.save.noAnswer` in the bar. Everything typed is still there. It is fixed until "Save" got an answer: the same is sent again and never counts twice, a new chocolate is then opened. "Discard" shows what the shop has, without "Undo" |
| Left with "Back" | The next page says `admin.save.kept`, and `admin.save.photoLost` when a photo was still on its way. After a save without an answer it says nothing. "Back" while it is being saved: "Saved", or `admin.save.open` when it was refused or no answer came |
| The address of a chocolate that was in the shop is changed | `admin.edit.addressHint`: shared links stop working |
| Place is taken | The two items swap, the list says so |
| Removing | A dialog: it leaves the shop, stays in old orders and can be restored |

### 4.7 Discount codes · `/admin/codes` · owner
List: code, what it does, valid until, used, given away, on, off or ended. "Add a code". **One code,** with the arrow back to the list: code, percent or amount, value, at most, orders from, start, end, total uses, uses per client, "Only for chosen clients", switched on. A sentence at the top always says what it does: "10% off, at most AED 60, once per client, no end". A last day that is over is refused, but a code that has ended can still be changed. A new one has "Save" from the beginning, which leads to the first field that is missing. **Who has it** below names the clients who have the code in their account, each with a link, whoever got it last first. After 50 it says how many more. Missing when nobody has it. `FR-ADC-01`, `02`.

### 4.8 Settings · `/admin/settings` · owner
Three parts, one below the title beside the other: **The shop · Team · You and this device**. The title is always "Settings", the browser names the part. The last one is for the staff too: their "Settings" leads straight to it, and they see no other.

**The shop**, `/admin/settings`, owner. One page, one Save. `FR-ASE-01` to `05`, `07`. Branches, times and extras are one line each, which opens to be changed.

1. **Pause new orders** with the consequence in words.
2. **Delivery:** the seven emirates as switches, fee, "Free from (boxes)", hours ahead.
3. **Pickup:** the branches, each with name and address in both languages and a switch. "Add a branch". Hours ahead. A branch cannot be saved without its four texts. Switched off, pickups that are already ordered stay as they are.
4. **Times of day:** from, to, deliveries per time. "Add a time". Closed days, each says how many orders it has, and one without a date is not saved.
5. **Extras:** name, price, question for the customer, on or off.
6. **Shop:** names, phone, WhatsApp, email and its language, tax number with what it does, trade licence, About text in both languages.

**Team**, `/admin/settings/team`, owner. `FR-ASE-06`. One line for each, with name, email, role, and a word if somebody is switched off or has not chosen a password yet, and "you" at one's own, which stands last: it grows as soon as there is a second owner, and would push the others under the finger. It opens to change the role, switch off, send a new link. Whoever has not chosen a password yet has "Take back the invitation" instead of "Switch off". "Invite someone" below. These act at once and do not wait for Save, the answer says who is what now ("Mona is staff now."), and the button rests for a moment: the opposite stands in its place. The last owner is protected, and whoever changes their own account is asked first.

**You and this device**, `/admin/settings/me`, owner and staff. `FR-ADM-06`. Six rows: the other language · dark mode · **Sound for new orders**, which sounds once so that one knows it · **Notify this device** · "Open the shop" · name and role, with "Sign out". All of it counts at once, for this device only.

| State | Shows |
|---|---|
| The page of the orders was loaded again | The sound waits for the first tap anywhere: a browser is silent before |
| The browser does not allow notifications, or it is an iPhone without the shop on its home screen | The switch stays off, `admin.me.notifyDenied` or `notifyIphone` says why |
| Signing out got no answer | `errors.UNKNOWN`, and one is still signed in |

---

## 5. Emails and notifications

When they are sent: [ARCHITECTURE 12](ARCHITECTURE.md#12-notifications). Texts: `messages/*/email.json`. In the language of the order, with a login the one chosen in the account. For the team the language chosen in the settings. One idea and one button per email.

| Message | Subject, English | Subject, Arabic | Button |
|---|---|---|---|
| Received | We have your order 481042 | استلمنا طلبك رقم 481042 | See your order |
| On the way | Your order 481042 is on its way | طلبك رقم 481042 في الطريق | See your order |
| Ready, for a pickup | Your order 481042 is ready | طلبك رقم 481042 جاهز للاستلام | See your order |
| Delivered | Your order 481042 was delivered | تم توصيل طلبك رقم 481042 | Order it again |
| Picked up | Your order 481042 was picked up | تم استلام طلبك رقم 481042 | Order it again |
| Cancelled | Your order 481042 was cancelled | أُلغي طلبك رقم 481042 | See your order |
| Time changed | Your order 481042 has a new time | موعد جديد لطلبك رقم 481042 | See your order |
| Team: new order | New order 481042, tomorrow between 4 pm and 7 pm, 353 AED | طلب جديد رقم 481042، غدًا بين 4 م و7 م، 353 درهم | Open the order |
| Team: new pickup | New order 481042 for pickup, tomorrow between 4 pm and 7 pm, 323 AED | طلب استلام جديد رقم 481042، غدًا بين 4 م و7 م، 323 درهم | Open the order |
| Team: invitation | You are now part of the LAYL team | أهلًا بك في فريق ليل | Choose a password. Below it where to sign in later |
| Team: password | Choose a new password | اختر كلمة مرور جديدة | Choose a password |

An unpaid card order that ran out sends nothing. **Browser notifications** use the subject alone, for a new time the first sentence as well, without any amount: a locked phone shows them to everyone. The team reads "New order 481042" or "Order 481042 was cancelled by the customer" and when it is due.

---

## Words we use

One thing has one name, everywhere.

| English | Arabic | Not |
|---|---|---|
| Chocolates | الشوكولاتة | Menu, Products, Collection |
| Shop, in the menu | تسوّق | Menu, Available items: "menu" is also what one presses to open it |
| box, boxes (in the cart) | علبة، علبتان، علب | items, قطعة: that sounds like one of the 15 pieces |
| pieces (inside a box), "A box of 15 pieces" | حبة، حبات، «علبة من 15 حبة» | items, size |
| Cart | السلة | Bag, Basket |
| Add to cart | أضف إلى السلة | Buy now |
| Checkout | إتمام الطلب | Payment |
| Place order | تأكيد الطلب | Submit, Confirm |
| Continue as guest | المتابعة كضيف | Skip |
| Sign in, Sign out | تسجيل الدخول، تسجيل الخروج. In the header, where there is little room, «دخول» | Log in, Login |
| Make it a gift | اجعلها هدية | Personalise |
| Gift ribbon, Greeting card | شريط هدية، بطاقة تهنئة | Add-ons |
| Sold out | نفدت الكمية | Out of stock, Unavailable |
| Only 3 boxes left | بقيت 3 علب فقط | Hurry |
| Delivery | التوصيل | Shipping |
| Pickup, the branch | الاستلام من الفرع، الفرع | Click and collect, Store |
| The earliest time | أقرب موعد | As soon as possible, ASAP |
| Full, Closed, Too soon | محجوز، مغلق، مبكر جدًا | Unavailable |
| Discount code | رمز الخصم | Coupon, Promo, Voucher |
| Cash on delivery, Cash at the branch, Card | نقدًا عند الاستلام، نقدًا في الفرع، بطاقة | COD |
| Mobile | رقم الهاتف المتحرك | Phone number |
| Order 481042 | طلب رقم 481042 | #481042 |
| Received, Being prepared, On the way, Delivered, Cancelled | استلمنا الطلب، قيد التحضير، في الطريق، تم التوصيل، ملغى | Processing, Shipped |
| Ready for you, Picked up | جاهز للاستلام، تم الاستلام | Collected |
| Waiting for payment | بانتظار الدفع | Pending |
| Order it again | اطلبها مجددًا | Reorder |
| My orders | طلباتي | Track, History, Your orders |
| Find my order, the button | ابحث عن طلبي | Track |
| Repeat last order | تكرار آخر طلب | Reorder |
| Tell me when it leaves, Tell me when it is ready | أخبرني عند خروج الطلب، أخبرني عندما يجهز الطلب | Enable notifications |
| Stop the movement | إيقاف الحركة | Pause animations |

Admin words are in `messages/*/admin.json`.

### How we write
- **Short, warm, exact.** Say what happens next. "We have your order. It arrives tomorrow between 4 pm and 7 pm."
- **Speak to one person.** "Your cart", "سلتك". Arabic uses the polite plain form, no slang, no gender where it can be avoided.
- **Never blame.** "Tell us the area", not "Invalid area".
- **No sales pressure and no perfume.** Not "Hurry", not "Indulge", not "exquisite". Name the filling instead.
- **Arabic is written, not translated.** It may say something else to mean the same: "See it" is «التفاصيل».
- **Numbers and times:** Latin digits in both languages, 12-hour clock, dates "28 December", «28 ديسمبر». What arrives has its weekday too: "Friday, 1 January", «الجمعة، 1 يناير». No year, except for something past of another year, and never torn between two lines, unless it is wider than the phone in very large letters.
- **Plurals:** always ICU plurals, in Arabic all six forms. A test checks it.
- **No exclamation marks, no capitals, no "please" in every sentence.**

---

## Not in the preview

Described above and built from the same parts. **Draw it in the running app, on a phone first, and give it its loops.** Where the preview differs from this file, this file is right.

**The preview is older than the client's message about boxes, pickup and 24 hours** (2026-12-28). It still shows sizes, "from", "as soon as possible", delivery on the same day, and everything as a delivery. Take the look from it, not these contents.

| What | In the preview | In the app |
|---|---|---|
| Legal pages, sign in as its own page, forgotten password | missing | Like About us, like the welcome slab, like the admin login |
| Calendar for "Another date" | the button only | A dialog, see [DESIGN](DESIGN.md#choice-cells) |
| Preparation list, slips, one client, one code | missing | Tables and forms like the pages around them |
| **Sizes** of a box | three or four to choose from, on every page | One row "A box of 15 pieces" with the price, like an item with one size in the preview. Prices without "from" |
| **Delivery or pickup** at the checkout | missing | Two options on top, in the look of the sizes: on phones cells side by side with name above price, on wide screens rows |
| **Time** at the checkout | "As soon as possible, today by 3:10 pm" | The same row with "The earliest time, tomorrow between 4 pm and 7 pm" |
| Pickup on the order page, in the admin, on the slip | missing | The same places with other words, see 3.7 and 4.3 |
| One item in the admin | photos, background, sizes | All blocks of the table in 4.6 |
| Settings | without extras, closed days, About text | All six blocks of 4.8 |
| Dashboard | sample figures | "Orders by status", failed emails, payments to give back as well, the line while the shop is paused, weeks instead of days on a phone |
| Closed days, paused shop, offline, changed price, "Take 2", expired payment | missing | The state tables above |
| Bars at checkout and on the card page | `position: fixed` | `position: sticky`, see [DESIGN, traps](DESIGN.md#technical-traps) |
| The strip at the top | a tool of the preview | does not exist |
