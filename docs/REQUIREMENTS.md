# Requirements

What the finished shop must do, and how we know it does. Every requirement has an ID. Tasks in [PHASES.md](PHASES.md), tests and commit messages refer to these IDs.

**Priority:** **M** = must be in the first release · **S** = should be, unless it delays the release.

**Contents:** [1 Roles](#1-roles) · [2 Business rules](#2-business-rules) · [3 Shop](#3-functional-requirements-shop) · [4 Admin](#4-functional-requirements-admin) · [5 Non-functional](#5-non-functional-requirements) · [6 Left out on purpose](#6-left-out-on-purpose)

> **The shop sells six items, and each one is a box of 15 pieces** with one price. That is why there are no sizes to choose, no categories, no search, no filters and no recommendations. Do not add them "for later".
>
> **One word, two meanings.** An **item** is one thing in the cart. A box of 15 pieces is **one** item. "Pieces" is only used for the chocolates inside. Customers read "4 boxes", «4 علب», never "items" or «قطع»: next to "a box of 15 pieces" that sounds like pieces.

---

## 1. Roles

| | Visitor / guest | Customer | Staff | Owner |
|---|:-:|:-:|:-:|:-:|
| Look around, fill a cart, order | ✓ | ✓ | ✓ | ✓ |
| See an order through its secret link, on the device it was placed on, or by number and email | ✓ | ✓ | ✓ | ✓ |
| Order history, codes on the account | | ✓ | | |
| See all orders, change status, print, edit delivery details | | | ✓ | ✓ |
| See and change stock | | | ✓ | ✓ |
| See the total of one order (needed to collect cash) | | own | ✓ | ✓ |
| Dashboard, revenue, exports | | | | ✓ |
| Clients | | | | ✓ |
| Chocolates: texts, prices, photos | | | | ✓ |
| Discount codes, settings, team | | | | ✓ |
| Mark a payment as given back | | | | ✓ |

A staff member sees three entries in the sidebar: Orders, Stock and Settings, and of the settings only "You and this device". Anything else answers "not found", also when the address is typed by hand.

---

## 2. Business rules

Source: **C** = confirmed by the client · **B** = stated in the brief · **A** = our assumption, see [PRD 6](PRD.md#6-assumptions).

| ID | Rule | Source |
|---|---|:-:|
| BR-01 | Money is counted in whole fils (1 AED = 100 fils). All prices are multiples of 25 fils, the smallest coin | A |
| BR-02 | Line total = quantity × (price of the box + its extras) | A |
| BR-03 | Number of items = sum of quantities. A box counts as 1, not as 15. Extras never count | C (box: A) |
| BR-04 | Delivery costs 30 AED. With **more than 3 items**, that is from the 4th on, it is free. Both numbers can be changed in the settings. **Pickup never costs anything** (`BR-31`) | B, C |
| BR-05 | One discount code per order. It reduces chocolates and extras, never delivery, and never below zero. Percentages are rounded to the nearest 25 fils, halves up | C (rounding: A) |
| BR-06 | Total = items − discount + delivery. For a pickup, delivery is 0 | A |
| BR-07 | With a tax number: prices include 5% VAT, the VAT part = total × 5 ÷ 105, rounded to the fils, and "Prices include VAT" and "Tax Invoice" appear. Without one: the VAT part is 0 and nothing about VAT is shown | A |
| BR-08 | Stock is taken when the order is placed. A card order holds it for 30 minutes until paid | A |
| BR-09 | Cancelled and expired orders give the stock back, exactly once | A |
| BR-10 | Bringing a cancelled order back takes the stock again and is refused if there is not enough. A code that is used up or a delivery time that is full meanwhile does not stop it, but the team is told | A |
| BR-11 | **Nothing is delivered earlier than 24 hours after ordering.** The customer chooses a day and a time whose **beginning** is at least 24 hours away, at most 30 days ahead. Ordered at 2 pm: tomorrow from 4 pm to 7 pm is possible, tomorrow from 1 pm to 4 pm is not. The shop says so before anybody chooses, and **the server checks it again when the order is placed**. The hours can be changed in the settings. The limit of a time counts deliveries only | C |
| BR-12 | Name in chocolate, on the boxes where the owner allows it, free: up to 20 characters, Arabic or English, no emoji. Greeting card: up to 200 characters | C (length: A) |
| BR-13 | Quantity per line: 1 to 50, and never more than the stock. **One order holds 50 boxes at most**, over all its lines: otherwise one invented order could take every box of the shop. Who wants more is told to call. In the list all boxes of one chocolate count together, also those with a name | A |
| BR-14 | The driver needs at least one UAE mobile number. The buyer's own number may be foreign if a recipient with a UAE mobile is given. A pickup needs no driver, so any number will do | A |
| BR-15 | The team can move an order to any status, also backwards. Only "Waiting for payment" cannot be chosen, it belongs to the payment. "Cancelled" has a button of its own, and a delivered order goes back a step first (FR-AOR-12). Every change is recorded with name and time. A customer can cancel only until preparation starts | B |
| BR-16 | An order keeps the names, prices and address from the moment it was placed | A |
| BR-17 | **Landing page:** up to 4 boxes take turns, in the order the owner gave them (place 1 to 4). Only items whose cover photo has no background. A sold-out box is skipped. Is only one left, it stands without taking turns. Are all sold out, they are all shown and say so | C |
| BR-18 | The Shop page shows all visible items: those with a place first, in that order, then the others, oldest first. Sold-out items stay where they are | A |
| BR-19 | One note per item at most, the first that applies: **Sold out** · **Only n boxes left** (at or below its warning level) · **New** · **Most ordered** | A |
| BR-20 | "New" for 14 days after an item was first published | A |
| BR-21 | "Most ordered" stands on one item only: the one sold most often in the last 30 days, orders that were cancelled or never paid left out. No sales, no note | B |
| BR-22 | An item is on offer when an old price is set that is higher than the price. Old and new price are shown | B |
| BR-23 | Order numbers have six digits and are drawn at random. Nobody can count through them, name the next one at a branch, or read from two of them how much the shop sells | A |
| BR-24 | All dates and times are Dubai time | A |
| BR-25 | At most 3 unfinished cash orders per phone number or email. An order with nothing to pay is always possible | A |
| BR-26 | Delivery only to emirates that are switched on, for one fee. Pickup has no such limit | C |
| BR-27 | When the shop pauses orders, everything can be looked at but not ordered, and the shop says so | A |
| BR-28 | An item can be shown in the shop when it has a name and a sentence in both languages and a price above 0. Without a photo it can be shown too, with a warning in the admin | A |
| BR-29 | Amount to collect = the total, as long as the order is neither paid nor cancelled. A card order that was never paid and is taken on by the team anyway becomes a cash order | A |
| BR-30 | **Every item is one box of 15 pieces**, with one price and one stock. Nobody chooses a size or a number of pieces | C |
| BR-31 | **An order is delivered, or picked up at one of the branches without a fee.** The owner keeps the list of branches, each with name and address in both languages, and switches each one on or off. Without an active branch the shop only delivers. **All branches share one stock** and the same days and times as a delivery, without a limit per time. Pickup has its own number of hours ahead, 24 as well | C |

**Worked examples.** These rows are unit tests (`P2A-01`), with a tax number set and the sample prices.

| Cart | Items | Subtotal | Discount | Delivery | Total | VAT inside |
|---|:-:|--:|--:|--:|--:|--:|
| 4 × Pistachio at 135 | 4 | 540.00 | 0.00 | 0.00 | **540.00** | 25.71 |
| 3 × Pistachio at 135 | 3 | 405.00 | 0.00 | 30.00 | **435.00** | 20.71 |
| 1 × Evening Box at 165 | 1 | 165.00 | 0.00 | 30.00 | **195.00** | 9.29 |
| The same, picked up at the branch | 1 | 165.00 | 0.00 | 0.00 | **165.00** | 7.86 |
| 1 × Evening Box at 165 with a ribbon at 10 and a card at 8, and 1 × Raspberry at 140 | 2 | 323.00 | 0.00 | 30.00 | **353.00** | 16.81 |
| The same with `WELCOME10` (10%: 32.30, rounded to 32.25) | 2 | 323.00 | 32.25 | 30.00 | **320.75** | 15.27 |
| 2 × Rose Box at 155 with `EVENING25` (25 off) | 2 | 310.00 | 25.00 | 30.00 | **315.00** | 15.00 |
| 3 × Pistachio at 135, one of them with a greeting card at 8 | 3 | 413.00 | 0.00 | 30.00 | **443.00** | 21.10 |
| 1 × Pistachio at 135 with a code of 150 off | 1 | 135.00 | 135.00 | 30.00 | **30.00** | 1.43 |
| The same, picked up at the branch | 1 | 135.00 | 135.00 | 0.00 | **0.00** | 0.00 |
| 2 × Evening Box at 165, each with a ribbon | 2 | 350.00 | 0.00 | 30.00 | **380.00** | 18.10 |
| 5 × Saffron Box at 175, 15% off, at most 60 | 5 | 875.00 | 60.00 | 0.00 | **815.00** | 38.81 |

---

## 3. Functional requirements: shop

### Entry and sign-in

| ID | P | Requirement | Accepted when |
|---|:-:|---|---|
| FR-ENT-01 | M | **Nobody is asked on arrival.** "Sign in" stands at the top and opens the choice of Google, Apple or guest | The strong button there is a way to sign in, that is what was pressed. On phones at the top of the first page and in the menu, on wide screens in the header of every page. Also in My orders and at the checkout. Whoever does not press it is a guest. A sign-in that fails comes back to the choice |
| FR-ENT-02 | M | A guest needs nothing | No data is asked before the checkout. "Continue as guest", a quiet link below the choice, leads back to where one came from |
| FR-ENT-03 | M | Sign in with Google | Works on localhost and in production. Cancelling returns to the same page with a calm message |
| FR-ENT-04 | M | Sign in with Apple | Works on a public HTTPS address. Without its keys the button is hidden |
| FR-ENT-05 | M | Signing in keeps the place and the cart | Signing in from checkout returns to checkout with everything still filled in |
| FR-ENT-06 | M | Earlier guest orders with the same verified email appear in the account | Order as a guest, sign in with that email: the order is listed |
| FR-ENT-07 | M | Sign out | The account asks to sign in again. The cart on this device stays |
| FR-ENT-08 | M | Visitors who come from Instagram and similar apps do not end in a dead end | Google refuses to sign in inside these apps. There "Continue as guest" comes first, and instead of the Google button one line says "To sign in, open this page in Safari or Chrome." with "Copy link" |

### Home and text pages

| ID | P | Requirement | Accepted when |
|---|:-:|---|---|
| FR-HOM-01 | M | **The first page always shows the boxes** | No order, no greeting and no question stands in front of them. On phones, only for somebody who has ordered before, one quiet row on top of the glass: "My orders", and what is most useful now: when the next order arrives, that it is on its way, that its payment is missing. On wide screens "My orders" stands in the header |
| FR-HOM-02 | M | **Up to four boxes take turns by themselves** (`BR-17`) | Every 4 seconds the box sinks into the liquid chocolate, the liquid changes its colour, the next box rises. Name, sentence and price change with it. A line under the current box is the clock, thicker than the waiting ones, on phones too. During the turn it is empty, then it fills |
| FR-HOM-03 | M | The visitor stays in charge of the boxes | A tap on a line (a name on wide screens) or a swipe shows that box at once and the clock starts anew. A pause button. The clock waits while the stage is out of view, the phone menu is open, the mouse rests on the shelf, a finger is down or the keyboard focus is in the shelf. With "Stop the movement" or reduced motion nothing turns by itself |
| FR-HOM-04 | M | **The first page shows each chocolate once** | Under the stage "More chocolates": those that are not among the boxes, two at most, as tiles with photo, name, price, old price, one note by `BR-19`. Then "See all chocolates". Nothing left: only the button |
| FR-HOM-05 | M | A tile comes alive | Its own chocolate starts to flow when the mouse or the keyboard reaches it, on touch screens in the row in the middle of the screen |
| FR-HOM-06 | M | What is in a box, and what delivery costs | One block: 15 pieces in every box, where we deliver, the fee, from how many boxes it is free, and that one can pick it up at a branch without a fee, if that is offered. Always from the settings. A link to About us |
| FR-HOM-07 | M | About us, Refunds, Privacy, Terms | Both languages, linked in the footer. About us also shows areas, fee, times, how long ahead to order and, if pickup is offered, every active branch with its address and the map |
| FR-HOM-08 | S | A returning customer repeats their last order with one tap | "Repeat last order" in the quiet row, as soon as all orders have arrived. What is available goes into the cart, what is missing is named |

### All chocolates

| ID | P | Requirement | How we know |
|---|:-:|---|---|
| FR-LST-01 | M | **"Shop" is a page of its own with all chocolates** | `/shop`, like a printed card: one row each with photo, name, one sentence, price, old price, one note by `BR-19`. One column on phones, two on wide screens. No categories, no search. Above it one sentence with the 15 pieces and the earliest delivery |
| FR-LST-02 | M | **Fill the cart without opening a chocolate** | "Add" becomes − 1 +. Plus adds a plain box, minus takes only plain ones away. A box with a name, a ribbon or a card is never removed from here. Limits from `BR-13`, the reason is said. Sold out: the word instead of the button. Paused: one sentence above the list, and nothing to press. The rest of the row opens the chocolate |
| FR-LST-03 | M | The way on | On phones, as soon as something is in the cart, the bar at the lower edge: the total, said to be with delivery, from how many boxes that is free, "See cart" |

### One chocolate

| ID | P | Requirement | Accepted when |
|---|:-:|---|---|
| FR-ITM-01 | M | The chocolate stands still on its own moving ground, further photos as small pictures | Usable with the keyboard, by swiping on phones, and with the small pictures. Each photo has a description in both languages |
| FR-ITM-02 | M | What is in it and what it costs | "A box of 15 pieces" and the price in one row, on offer with the old price struck through behind it, "Only 2 boxes left" when few are left. On a phone name, sentence, price and button are visible before anything is scrolled |
| FR-ITM-03 | M | How long it takes | Directly under the price: "Delivery takes at least 24 hours. The earliest is tomorrow between 4 pm and 7 pm." Hours from the settings, the time from the same function as the checkout |
| FR-ITM-04 | M | "Make it a gift" | Closed until it is opened. Holds the name in chocolate (`BR-12`), ribbon and greeting card. Never preselected. Ticking one changes the price on the button at once. The card opens a field for its text |
| FR-ITM-05 | M | The name appears on a small chocolate plaque while typing | Beside or directly under the field, because the keyboard of a phone hides the rest. Limit and characters from `BR-12` |
| FR-ITM-06 | M | Quantity | Limits from `BR-13`. The reason is said when the limit is reached |
| FR-ITM-07 | M | The button shows the exact price of what is selected | (price + extras) × quantity, always |
| FR-ITM-08 | M | Contents and shelf life in one line | "Contains milk, soy and nuts. Best within 3 weeks, between 16 and 18 °C." |
| FR-ITM-09 | M | Sold-out item | Says so instead of the button and shows up to three items that are available |

### Cart

| ID | P | Requirement | Accepted when |
|---|:-:|---|---|
| FR-CRT-01 | M | The cart opens after adding, and one can go on shopping | One ring runs through the liquid, then the cart takes the place of the slab. It is a page of its own, `/cart`: the arrow and the Back button return, "Continue shopping" below "Checkout" opens all chocolates. From the list it does not open by itself |
| FR-CRT-02 | M | **The items are what one sees** | One compact row per item. At 390 × 664 at least four rows are visible at once, at 1440 × 900 at least six. No subtotal, no delivery row, no VAT line: only the total and "Checkout" |
| FR-CRT-03 | M | Change the quantity, remove a line | Minus at 1 removes the line. It turns into "The Evening Box removed. Undo" and stays so until the cart is closed. The total follows at once |
| FR-CRT-04 | M | The way to free delivery | "2 more boxes and delivery is free" with a thin line that fills up, then "Delivery is free". Not for a pickup |
| FR-CRT-05 | M | The total comes from the server | Includes delivery, and the discount code if one is set. Whoever chose pickup at the checkout sees the total without delivery here too |
| FR-CRT-06 | M | Problems show on the line | "Only 2 boxes left." with "Take 2". "Sold out." with "Continue without it". "The price is now 170, it was 165." |
| FR-CRT-07 | M | The cart survives | Reload, language change, sign-in and 30 days on the same device |
| FR-CRT-08 | M | Empty cart | "Your cart is empty" and the way to the chocolates, also right after the last line was removed, below its "Undo". No total and no "Checkout" |
| FR-CRT-09 | M | Change a line | Its name and its photo open the item with everything filled in, on a gift a small "Change" says so. "Save changes" replaces the line instead of adding one |
| FR-CRT-10 | M | The cart names what many people may not eat | One line for everything in it: "Contains milk, nuts and soy." |
| FR-CRT-11 | M | The number on the cart reads as what is in it | A drawn bag with the number inside, none when it is empty. Screen readers hear "Cart, 2 boxes" |

### Checkout

| ID | P | Requirement | Accepted when |
|---|:-:|---|---|
| FR-CHK-16 | M | **Delivery or pickup** (`BR-31`) | The first question, two cells side by side: "Delivery" with its fee or "Free", "Pickup" with "Free". Delivery is preselected. Changing it changes the total at once and loses nothing that was typed. If the shop does not offer pickup, the question is missing and everything is delivered |
| FR-CHK-01 | M | One page with four more questions: when, where, who, how to pay | The date comes before the address, so nobody types an address for a day that is not available. On wide screens the order stays visible beside the form |
| FR-CHK-02 | M | **A day and a time, at least 24 hours ahead** (`BR-11`) | One sentence says "Delivery takes at least 24 hours." The earliest possible time is preselected and written out: "tomorrow between 4 pm and 7 pm". Days and times appear only after "Choose a day and time": the first five days that come into question, then "Another date". What cannot be chosen stays visible with one word: Full, Closed, Too soon. A time that has become too soon while the form was filled in is refused by the server, says why, and the next possible one is preselected |
| FR-CHK-03 | M | Address in three fields: emirate, area, "Street, building and flat" | Only active emirates. The note for the driver appears after "Add a note for the driver". For a pickup the active branches stand here instead, each with its address and a link to the map, and there is nothing to type. With several branches one has to be chosen, none is preselected, except for a customer who comes back: the branch of their last pickup. With one it is simply shown |
| FR-CHK-04 | M | Name, mobile, email | Guests need no account. The browser can fill them in |
| FR-CHK-05 | M | "Someone else will receive it" | Asks for the recipient's name and UAE mobile. Card is then preselected. With cash it says: "The person receiving it will be asked to pay." For a pickup one sentence takes its place: "Your order number is enough. Somebody else can pick it up for you too." |
| FR-CHK-06 | M | Cash or card | No extra charge for either. Cash is paid at the door, for a pickup at the branch |
| FR-CHK-07 | M | Discount code behind "I have a discount code" | See Discounts |
| FR-CHK-08 | M | The amounts are explained here, once | Subtotal, discount, delivery (for a pickup "Pickup, free"), total. "Prices include VAT" by `BR-07` |
| FR-CHK-09 | M | Signed-in customers find everything filled in, from their account and their last order, delivery or pickup included | A returning customer finishes in four taps. Everyone else sees one line: "Sign in and we fill in your last address and show your codes." |
| FR-CHK-10 | M | Clear errors | "Place order" is never greyed out. Pressed too early, it leads to the first missing field, with the message next to it. Nothing typed is lost, not even by a reload |
| FR-CHK-11 | M | One press, one order | The button shows progress. Double clicks and bad connections never create a second order |
| FR-CHK-12 | M | Something changed while filling in the form | Old and new total, or why the time is no longer possible, are shown and the customer decides again. If something sold out: "Take 2" or "Continue without it", with the new total |
| FR-CHK-13 | M | No distractions | Header with only the wordmark and "Back to cart", footer with only Refunds, Privacy and Terms. On phones total and "Place order" stay in the bar at the lower edge, every field has a row of its own |
| FR-CHK-14 | M | One last look at the order before paying | On phones one line, "2 boxes, Show", opens all lines with extras and texts. On wide screens they stand beside the form |
| FR-CHK-15 | S | Connection lost | "You are offline. Everything you typed is safe." |

### Discounts

| ID | P | Requirement | Accepted when |
|---|:-:|---|---|
| FR-DSC-01 | M | Type a code in the checkout | Upper or lower case, spaces and Arabic digits are forgiven |
| FR-DSC-02 | M | Codes on the account are listed at checkout | The ones that fit the cart stand above the first question, one tap applies one. Codes that need a larger order stand at the discount field and say so |
| FR-DSC-03 | M | Precise answers | Unknown, ended, not started yet, already used, used up, for another account, or "This code needs an order of 150. You are 22 away." |
| FR-DSC-04 | M | One code at a time, removable | A new one replaces the old one |
| FR-DSC-05 | M | Limits hold when many people use a code at once | The last use is given to one person only |

### Payment

| ID | P | Requirement | Accepted when |
|---|:-:|---|---|
| FR-PAY-01 | M | Cash, at the door or at the branch | The order is received at once |
| FR-PAY-02 | M | Card page for demonstration | Looks real, says "Demonstration", a test number is already filled in so that nobody types a real card, sends no card data to the server |
| FR-PAY-03 | M | The chocolates are held for 30 minutes while paying | The page says until when. After a failure: try another card, or pay cash instead |
| FR-PAY-04 | M | Only the server decides that an order is paid | Opening the success address by hand changes nothing |
| FR-PAY-05 | M | Returning to an unfinished payment | The order page offers "Finish paying" while the time lasts |
| FR-PAY-06 | M | "Change order" on the card page, or the Back button | The unpaid order is cancelled, its stock is free again, the checkout is filled in as before |
| FR-PAY-07 | M | A real gateway (Phase 7) | Hosted page of the provider, signed webhook, refunds |

### Order page

| ID | P | Requirement | Accepted when |
|---|:-:|---|---|
| FR-ORD-01 | M | Status, expected time, items, texts, address and amounts behind a secret link | The status stands on the slab, beside the chocolate that was ordered. For a pickup the steps are Received, Being prepared, Ready for you, Picked up, and the chosen branch, its address and a link to the map take the place of the customer's |
| FR-ORD-02 | M | A clear moment of success after ordering | "Thank you, Sara", when it arrives or can be picked up. The cart is empty again |
| FR-ORD-03 | M | The status updates by itself | Within 30 seconds |
| FR-ORD-04 | M | **My orders, without an account too** | A device remembers the last ten orders placed on it for 90 days: the running ones on top, earlier ones below with "Order it again". A card order that was given up, or ran out of time, and was never paid is left out: nobody placed it. Its link still opens it. Any other one is found with its number and email and joins them, signed in too: limited per address, a wrong pair gives one neutral answer. "Forget these orders" and signing out clear it |
| FR-ORD-05 | M | "Need to change something?" | WhatsApp and "Call us", and "Cancel order" until preparation starts. Asks once, then confirms. Later the heading is "Do you have a question?". A link below the status leads there |
| FR-ORD-06 | M | Printable receipt | Tax invoice layout when a tax number is set |
| FR-ORD-07 | M | A guest is invited to keep the order by signing in | One quiet block under the details |
| FR-ORD-08 | M | A changed time is said openly | "The time has changed. Your order now arrives today between 7 pm and 10 pm." The page never shows a time that has passed as if it were still coming |
| FR-ORD-09 | M | Somebody to call, where people need it | WhatsApp and "Call us" in the menu, in the footer, on every order, and in My orders. On wide screens the number itself, because nobody can press a call there |

### Account

| ID | P | Requirement | Accepted when |
|---|:-:|---|---|
| FR-ACC-01 | M | "My orders" of somebody signed in: the next one large, with when it arrives as its headline, further and earlier ones as rows, below them codes and details | Four running orders need little more than one screen of a phone. Also after signing out and in again, on any device |
| FR-ACC-02 | S | "Order it again" | As `FR-HOM-08` |
| FR-ACC-03 | M | Discount codes of the account with value, condition and end | "Use it" puts one into the checkout |
| FR-ACC-04 | M | Name, mobile, language of the emails | Can be changed. The address comes from the last delivery |
| FR-ACC-05 | M | Delete the account | Login, codes and devices are removed. Orders stay for bookkeeping without a link to the login |

### Notifications

| ID | P | Requirement | Accepted when |
|---|:-:|---|---|
| FR-NTF-01 | M | Emails to the customer: received, on the way (or ready for pickup), delivered (or picked up), cancelled, new time | In the customer's language. Readable without images |
| FR-NTF-02 | M | Browser notifications for the customer, if they ask for them | The permission question appears only after pressing "Tell me when it leaves", for a pickup "Tell me when it is ready" |
| FR-NTF-03 | M | Browser notification to the team for each new order | Per device, switched on in "You and this device", so that staff reach it too |
| FR-NTF-04 | M | Failed emails are visible on the order | With "Send again" |
| FR-NTF-05 | M | On iPhone and iPad: explain the Home Screen step | Shown only there |

### Language, light and dark, movement, screens

| ID | P | Requirement | Accepted when |
|---|:-:|---|---|
| FR-LNG-01 | M | Everything in Arabic and English | Also errors, emails, page titles and the admin. A test fails if a text is missing in one language |
| FR-LNG-02 | M | True right-to-left layout | Order, alignment, arrows, swiping and animations are mirrored. Numbers, prices and phone numbers are not |
| FR-LNG-03 | M | Switching the language stays on the page | Cart and typed text are kept |
| FR-LNG-04 | M | Light and dark mode | **Light:** white chocolate with ribbons of milk chocolate. **Dark:** dark chocolate. Light until the visitor chooses, whatever the device says, and the choice is remembered. No flash while loading. Switch in the footer and in the phone menu; the page melts from one into the other |
| FR-LNG-05 | M | Every device: phones first, also lying on their side, folding phones, tablets, computers, from 320 to 2560 pixels wide | No sideways scrolling, nothing cut off, targets of at least 44 pixels, the main action visible without scrolling, except on a phone lying on its side. `npm run test:layout` in 14 sizes |
| FR-LNG-06 | M | "Stop the movement" | In the footer, and as a switch in the phone menu. Works at once, is remembered, stops the boxes too. The device setting for reduced motion is respected without asking |
| FR-LNG-07 | M | Menu on phones: a list from the top | On paper, one row below the other: Shop, My orders, About us, Sign in (or the first name), WhatsApp and Call us, the other language, "Dark mode" and "Movement" with a switch each. The page stays visible below. A tap beside it, Escape and "Close" close it, a switch does not |
| FR-LNG-08 | M | **A way back** | An arrow at the start of the header, on every page but the first. On wide screens it stands in the margin, so that the menu keeps its place. It leads to the page one came from, at the same place, otherwise to all chocolates. In the admin from one order, client, chocolate or code, and from "What to make", to its list |

---

## 4. Functional requirements: admin

### Shell

| ID | P | Requirement | Accepted when |
|---|:-:|---|---|
| FR-ADM-01 | M | Separate sign-in at `/admin/login` with email and password | Customers cannot enter. "Forgot password" works |
| FR-ADM-02 | M | Sidebar: Dashboard, Orders, Clients, Stock, Chocolates, Discount codes, Settings | "5 new" next to "Orders". On phones the same list as in the shop, and "5 new" in the header |
| FR-ADM-03 | M | Works on a phone and a tablet | Every daily task can be done on a 390-pixel screen |
| FR-ADM-04 | M | Mistakes can be undone | "Undo" for small actions. A question only before things that cannot be undone |
| FR-ADM-05 | M | Unsaved changes are protected | A warning before leaving, and what failed is said in words |
| FR-ADM-06 | M | "You and this device": language, dark mode, sound for new orders, notifications, "Open the shop", name, "Sign out" | A part of the settings that everybody in the team has. The sidebar holds only pages of the admin |

### Orders

| ID | P | Requirement | Accepted when |
|---|:-:|---|---|
| FR-AOR-01 | M | List sorted by when each order is due, with what to make and its photo, number, client and who receives it if that is somebody else, pickup or emirate, total, status, when it was placed and delivered | What has to be made stands on top, then what is on its way or waits for its payment, finished orders at the end. "All" really shows all, page by page. Card orders that wait for payment stand there without a next step, and have a tab as long as there are some. Can be sorted by due, placed, delivered or total, in both directions. Filter by status, by when they are due, were placed or delivered, and by place. Search among all orders by number, name, phone, email or area, every word in any order, an Arabic name however it is typed (ا for أ, ه for ة, ي for ى). It says how many it found, the newest first |
| FR-AOR-02 | M | Everything about one order in one place | On top when it was placed, and the email beside the phone. Items, extras and their texts, the name in chocolate in large letters, address with map link or "Pickup" with the name of the branch, phone, payment, amount to collect, history |
| FR-AOR-03 | M | One button for the next step | "Start preparing", "Send out", "Mark as delivered". For a pickup "Mark as ready", "Mark as picked up" |
| FR-AOR-04 | M | Change to any status, only cancelling has its own way (`FR-AOR-12`) | Optional note, checkbox "Tell the customer", rules from `BR-15`. Going back from "On the way" or "Delivered" asks for the new time |
| FR-AOR-05 | M | New orders arrive by themselves | Within 15 seconds, without losing the place in the list. "Sound for new orders" can be switched on |
| FR-AOR-06 | M | Print an order slip | Without any price when someone else receives the order. If that person pays, only "Collect in cash 353". The slip of a pickup says so in large letters |
| FR-AOR-07 | M | Two people, one order | The second one sees what the first one changed instead of overwriting it |
| FR-AOR-08 | M | Mark a payment as given back (owner) | Recorded in the history |
| FR-AOR-09 | M | Edit address, phone, time, for a pickup the branch | Recorded in the history, which names what was changed and never what stood there before. The customer sees the new time (`FR-ORD-08`). Items cannot be changed, and a delivery does not become a pickup or the other way round |
| FR-AOR-10 | S | Preparation list for a day | Every item with the total number to make, and all names in chocolate |
| FR-AOR-11 | S | Note for the team | Never visible to the customer |
| FR-AOR-12 | M | **Cancel an order for somebody who calls** | A button of its own, for owner and staff, until the order is delivered. Asks once and says what happens to stock and money, "Tell the customer" is ticked, a note for the team is possible. Giving card money back stays with the owner (`FR-AOR-08`) |
| FR-AOR-13 | M | All orders of this client, from one order | For staff too. Their list of clients stays closed |

### Clients, stock

| ID | P | Requirement | Accepted when |
|---|:-:|---|---|
| FR-ACL-01 | M | Number of clients, and a list with name, phone, email, orders, amount spent, last order | Search by every word in any order, a name however it is typed, it says how many it found. Sorted by the last order, by orders or by the amount, in both directions, page by page |
| FR-ACL-02 | M | One client: contact, orders, codes | |
| FR-ACL-03 | M | Give a client a discount code, and take it back | It appears in their account at once, and disappears at once. Taking back works until they have ordered with it |
| FR-AST-01 | M | **All stock on one page:** six rows, each with minus, number, plus | One "Save" for everything that was changed. Works with a thumb |
| FR-AST-02 | M | Low stock is marked | The warning level is set per item in the editor |
| FR-AST-03 | M | Sold out in the admin means sold out in the shop | At once for new visitors, within 30 seconds on open pages |
| FR-AST-04 | M | Orders and edits at the same time stay correct | [ARCHITECTURE 7.6](ARCHITECTURE.md#76-editing-stock-and-items) |

### Chocolates

| ID | P | Requirement | Accepted when |
|---|:-:|---|---|
| FR-AMN-01 | M | List of items with photo, price, stock, place on the landing page | Items that are not in the shop are marked |
| FR-AMN-02 | M | Create and edit an item | Name and sentence in both languages, price, old price, stock, name in chocolate yes or no, allergens, shelf life, visible |
| FR-AMN-03 | M | Change a price or set an offer | Visible in the shop at once. Past orders do not change |
| FR-AMN-04 | M | Add several photos at once | Progress per photo. One bad file does not stop the others |
| FR-AMN-05 | M | Replace, remove and reorder **one** photo, or make it the cover | The other photos are untouched. Works by dragging and with buttons. Removing offers "Undo" |
| FR-AMN-06 | M | Remove an item from the shop | It disappears, stays in old orders and reports, and can be restored |
| FR-AMN-07 | M | How often an item was ordered | "84 sold so far, in 61 orders" on the item |
| FR-AMN-08 | M | Choose the moving background of an item | Four pictures that move: Chocolate, Raspberry, Pistachio, Saffron, in the mode the owner is looking at |
| FR-AMN-09 | M | Photos with a transparent background are recognised and framed by themselves | "No background" or "Has its own background" under each photo. Same size and same foot line in the shop, whatever the original looked like |
| FR-AMN-10 | M | Choose the place of a box on the landing page, 1 to 4 | Rule `BR-17`. A place that is taken is swapped |
| FR-AMN-11 | M | One "Save" for the whole item page | "2 unsaved changes", Discard, Save. Photo changes also wait for Save |

### Discount codes, settings, team

| ID | P | Requirement | Accepted when |
|---|:-:|---|---|
| FR-ADC-01 | M | Create, edit and switch off codes | Percent or amount, at most, orders from, start, end, total uses, uses per client, only for chosen clients |
| FR-ADC-02 | M | See how a code performs and who has it | Uses and total discount given. Its page names the clients who have it in their account |
| FR-ASE-01 | M | Pause new orders with one switch | `BR-27`. Orders already placed continue |
| FR-ASE-02 | M | Delivery: emirates, fee, free from this many items | Applies to the next quote |
| FR-ASE-03 | M | Times of the day with an optional limit of deliveries, **hours ahead** (`BR-11`), closed days | The checkout follows at once |
| FR-ASE-07 | M | Branches: name and address in both languages, on or off, and the hours ahead for a pickup (`BR-31`) | On: the checkout offers it at once. A branch cannot be saved without its four texts. Off: nobody can choose it any more, and pickups that are already ordered stay as they are and still show where to go. No active branch: only delivery |
| FR-ASE-04 | M | Extras: name, price, question for the customer, on or off | Offered with every item |
| FR-ASE-05 | M | Shop name, phone, WhatsApp, email, language of the emails to the team, tax number, trade licence, About text | |
| FR-ASE-06 | M | Team: invite, take an invitation back, change role, switch off, send a new password link | The last owner cannot be switched off or become staff |

### Dashboard and export

| ID | P | Requirement | Accepted when |
|---|:-:|---|---|
| FR-ADB-01 | M | Sales, orders, average order and clients of the period, on cream cards of different sizes | Sales compared with as many days before, until the same time of the day, as soon as the shop had orders that early. How many orders were cancelled, how many clients are new. Every number leads to the list behind it. No frames, no shadows, no icons |
| FR-ADB-02 | M | What needs attention | On phones directly under the numbers, on wide screens beside the chocolates. Late orders first. Low and sold-out items, failed emails, payments to give back. Each line leads to the place to fix it |
| FR-ADB-03 | M | Sales over the time: today by hour, up to 90 days by day, more by month | One calm bar chart, readable without colours, with "Show as table" |
| FR-ADB-04 | M | Sold and in stock: each chocolate with photo, number sold and what is left | All items. In how many orders and the sales in the table |
| FR-ADB-05 | M | Orders by status as one bar in pieces | With name and number beside each piece, never by colour alone. Each leads to those orders |
| FR-ADB-06 | M | Period: today, 7, 30 or 90 days, all | It opens on 7 days. Those are the last seven, today included |
| FR-EXP-01 | M | Export orders, order items, clients, items and stock to Excel | Opens with correct Arabic and each value in its column, also where Windows is set to Arabic. The column "Sales" adds up to what the dashboard says |

---

## 5. Non-functional requirements

### Experience and design

| ID | Requirement | Measured by |
|---|---|---|
| NFR-UX-01 | **Simple and calm.** One main action per screen, one message at a time | Review in every design loop |
| NFR-UX-02 | **Still piece, moving ground, one slab of glass.** Never glass or movement on lists and forms. The admin carries the chocolate as a still picture in its frame, and one slab on its sign-in | [DESIGN.md](DESIGN.md) |
| NFR-UX-03 | **At least three improvement loops per screen group** before a phase closes | Log in [design/UX-LOOPS.md](design/UX-LOOPS.md) |
| NFR-UX-04 | Design score of at least 34 of 40, no open P0 or P1 finding | `/impeccable critique` |
| NFR-UX-05 | Nothing looks machine-made: no pills around numbers, no gradient text, no rows of identical cards | [DESIGN 6](DESIGN.md#6-dos-and-donts) |
| NFR-UX-06 | A guest orders a box in under 90 seconds, a returning customer in under 30 | Timed run on a phone |
| NFR-UX-07 | Every state is designed: loading, empty, error, sold out, offline, long texts, no photo | State tables in [PAGES.md](PAGES.md) |
| NFR-UX-08 | **Phone first.** Every page is designed, built and judged at the size a phone browser really shows: 390 × 664 and 360 × 600. Before anything is scrolled, the main action is visible in the lower half, within reach of the thumb, and so is the first question of the page. What a press opens comes into sight, between the header and the bar | `npm run test:layout` on every page, one iPhone and one Android at every gate with screens |

### Speed and capacity

| ID | Requirement | Measured by |
|---|---|---|
| NFR-PRF-01 | Largest content visible in under 2.5 s, layout shift under 0.1, reaction under 200 ms, on a mid-range phone with 4G | `npm run test:speed`, with the values of Lighthouse for slow 4G, and a real phone |
| NFR-PRF-02 | 95% of page requests answered in under 500 ms with 200 people shopping | `npm run test:load`, first at gate 3, again in Phase 6 |
| NFR-PRF-03 | At most 200 KB of compressed JavaScript on arrival for home and item page. An empty page has 160 | `npm run test:speed`, [ARCHITECTURE 13](ARCHITECTURE.md#page-weight) |
| NFR-PRF-04 | A photo on a phone is at most 200 KB | `npm run test:speed`, check of generated sizes. Samples today: 31 to 40 KB at 960 px |
| NFR-PRF-05 | The moving ground never slows the page: no single task above 50 ms, scrolling stays smooth, no work while it is out of sight | Performance panel on a real mid-range phone |
| NFR-SCL-01 | **Ready to grow without a rewrite:** the app keeps nothing in memory that another copy would need. Two copies work side by side | Tests pass with two containers |
| NFR-SCL-02 | 50 people buying the last 10 at once: exactly 10 orders | Integration test |
| NFR-SCL-03 | Every list is read page by page, every query uses an index, no query runs once per row | Reviewer, and the query log at gate 3 and 5 |

### Reliability

| ID | Requirement | Measured by |
|---|---|---|
| NFR-REL-01 | No order is lost or doubled | Tests in [ARCHITECTURE 20](ARCHITECTURE.md#20-testing) |
| NFR-REL-02 | A failing email or push service never stops an order | Test with the mail server switched off |
| NFR-REL-03 | The app starts again by itself after a crash or restart of the PC | `restart: unless-stopped`, health check |
| NFR-REL-04 | Nightly backup, restored successfully at least once before launch | Written protocol in PROGRESS.md |
| NFR-REL-05 | The shop works without WebGL, without notifications and with a slow connection | Tests with each switched off |
| NFR-REL-06 | **Edge cases are planned, not discovered.** Every phase file lists them, and each one has a test or a written manual check | Tables "Edge cases" in [phases](PHASES.md) |

### Security and privacy

| ID | Requirement | Measured by |
|---|---|---|
| NFR-SEC-01 | Every admin page and action checks the role on the server | Automatic test over all routes and roles |
| NFR-SEC-02 | No card data touches our server | Code review and network check |
| NFR-SEC-03 | All protections in [ARCHITECTURE 15](ARCHITECTURE.md#15-security) are in place | Reviewer in every phase, `/security-review` in Phase 3, 4 and 6 |
| NFR-SEC-04 | No secrets in the repository or the image | Scan before each release |
| NFR-PRV-01 | Only data needed for the order is collected, and no tracking cookies are used | Review. This is also why no cookie banner is needed; the legal adviser confirms |
| NFR-PRV-02 | People can delete their account. The first release sends no marketing | `FR-ACC-05` |

### Access for everyone

| ID | Requirement | Measured by |
|---|---|---|
| NFR-A11-01 | WCAG 2.2 level AA | axe on every page, plus a manual check |
| NFR-A11-02 | The whole purchase works with the keyboard and with a screen reader, in both languages | Manual run in Phase 6 |
| NFR-A11-03 | Every drag or swipe has a button alternative | Review |
| NFR-A11-04 | Reduced motion and reduced transparency are respected, the movement and the boxes can be stopped by hand | Tests with all three |
| NFR-A11-05 | Text on the moving stage keeps 4.5 to 1 at every moment, in light and in dark mode | `npm run test:glass` |

### Upkeep, operation, search engines, law

| ID | Requirement | Measured by |
|---|---|---|
| NFR-MNT-01 | **Production quality with the simplest code that does it.** The rules in [ARCHITECTURE 5](ARCHITECTURE.md#5-code-rules) | `code-reviewer` |
| NFR-MNT-02 | **Every task passes the code reviewer** before its commit, in one or two rounds, and every phase once more as a whole | [PHASES, "The reviewer"](PHASES.md#the-reviewer), protocol in PROGRESS |
| NFR-MNT-03 | `npm run check` is green before every commit | |
| NFR-MNT-04 | Documents match the code at the end of every session | |
| NFR-OPS-01 | One command starts everything on a new PC | Tried on a clean copy in Phase 0 and 7 |
| NFR-OPS-02 | The same image runs locally and in production | Only environment variables differ |
| NFR-OPS-03 | All data can be exported and moved, and **another PostgreSQL server needs one changed setting, no change in the code** | [ARCHITECTURE 19](ARCHITECTURE.md#19-backup-export-moving), tried in P6-06 |
| NFR-SEO-01 | Titles, descriptions, language alternates, sitemap, product data with price and availability | Rich results test |
| NFR-LEG-01 | Prices include VAT and say so once a tax number is set (`BR-07`). Dirham symbol as the Central Bank requires: left of the number, same height, never together with "AED" | Review |
| NFR-LEG-02 | Legal texts, invoice wording, refund rules for food, allergen texts and licence display are approved by the client's adviser before launch | Phase 7 checklist |

---

## 6. Left out on purpose

The client found the first design *"too crowded"*, because *"the items in the whole store will be only 6 items"*. All of this was planned once and removed on 2026-12-28. **Do not build it, do not prepare for it.**

Categories and search · "On offer" and "New" bands on the home page · "You may also like" · announcement line · name tablet as a product of its own · items made to order and lead times · address book · location button · Instagram link · subtotal, delivery and VAT in the cart · pages of their own for delivery and for codes on the account · categories, extras per item, focal points, copy and preview of an item in the admin · opening hours besides the delivery times · custom date ranges on the dashboard.

**Two of them came back on 2026-12-30,** on the client's wish after using the shop: a page with all chocolates, and plus and minus without opening one (`FR-LST-01`, `FR-LST-02`). Without categories, search or filters.

The client's message of 2026-12-28 about boxes, pickup and 24 hours removed more: a choice of sizes or numbers of pieces · "as soon as possible" and delivery on the same day · and it needs none of these: opening hours of a branch apart from the times of the day · changing a delivery into a pickup after ordering.

If the range grows beyond about 12 items, categories and a search come back first. Until then the list is enough.
