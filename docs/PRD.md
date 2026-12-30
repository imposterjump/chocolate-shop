# Product requirements

Why this shop exists, who it is for, what the first release contains, and what still has to be confirmed. The detailed, testable list is in [REQUIREMENTS.md](REQUIREMENTS.md).

**Contents:** [1 The product in short](#1-the-product-in-short) · [2 Goals](#2-goals) · [3 People](#3-people) · [4 The journey](#4-the-journey) · [5 Scope](#5-scope) · [6 Assumptions](#6-assumptions) · [7 Confirmed decisions](#7-confirmed-decisions) · [8 What we need from the client](#8-what-we-need-from-the-client) · [9 Risks](#9-risks) · [10 Sources](#10-sources)

---

## 1. The product in short

An online shop for a luxury chocolate brand in the United Arab Emirates. **The whole range is six items, each a box of 15 pieces.** People choose one, add a name in chocolate, a ribbon or a card, in Arabic or English, as a guest or signed in with Google or Apple. **The order is delivered, or picked up at a branch without a fee, on a day and at a time at least 24 hours ahead.** They pay in cash or by card. The team runs everything from an admin side.

**Most customers use a phone.** The client called the mobile layout the most important thing. Everything is designed, built and judged on a phone first.

It starts on one local PC in Docker and can move to a cloud server later without changing the code.

The brand name "LAYL / ليل" is a placeholder.

**How it is built, in the client's words:** *"production level … but with the most simple and clean architecture at the same time."* It must be very secure, the edge cases must be covered, and it must be scalable, *"because we don't know how many users will use this application at once"*. A small shop, built properly, not a large system.

---

## 2. Goals

| Goal | We know it is reached when |
|---|---|
| **It belongs in the hand** | On a phone every page answers its question before anything is scrolled, and the next step waits under the thumb (`NFR-UX-08`). To be proven on a real iPhone and a real Android phone. **Until 2026-12-30 nobody has done that** |
| **Ordering feels effortless** | A guest orders a box in under 90 seconds, a returning customer in under 30 (`NFR-UX-06`) |
| **It feels like a luxury house, not like a template** | The client approved the look on 2026-12-28, in light and in dark. The real app must equal it at the end of Phase 1. Every page group goes through at least three improvement loops |
| **The owner needs no developer for daily work** | Prices, photos, stock, codes, delivery rules and texts are changed in the admin, also from a phone |
| **Orders are always right** | No lost, doubled or oversold order, proven by the tests in [ARCHITECTURE 20](ARCHITECTURE.md#20-testing) |
| **It can grow** | 200 people shop at the same time on one server. More servers or a cloud database need no code change |
| **The code stays simple** | Another agent checks every task before it is saved: is it clean, straightforward, secure, and is anything more complicated than it has to be? ([PHASES, the reviewer](PHASES.md#the-reviewer)) |

After launch the dashboard shows the numbers that matter: orders per day, average order, new and returning clients, cancelled orders, most ordered items. They come from the orders themselves, so no visitor tracking is needed.

---

## 3. People

The names are invented. Use them when testing: "Would Sara manage this, on her phone, with one hand?" All customers below hold a phone. A computer is the exception: Lina at work, and the owner in the evening.

| Who | Situation | What they need most | How the shop answers |
|---|---|---|---|
| **Sara, sends a gift** | Wants a box at her sister's door in Sharjah tomorrow evening | Certainty about day and time, a personal touch, no price in the box | Day and time come first at checkout. Name in chocolate, greeting card, "Someone else will receive it", delivery slip without prices |
| **Omar, comes back** | Wants the same box as last time, on his phone, without thinking about it. Comes past the branch every day | Speed | "Repeat last order" on the first screen, the checkout is filled in from the last order, pickup included, four taps |
| **Lina, has guests** | Needs six boxes for Thursday | Enough stock, exact time, someone to talk to | Up to 50 per line, honest stock, days up to a month ahead, WhatsApp link |
| **A first visitor** | Follows a link from Instagram on a phone, and stays inside Instagram | To see the chocolate, not a form | A link to an item opens the item. No popups, no forced sign-in. Google does not work inside Instagram, so the guest comes first there |
| **The owner** | Checks the shop between other things | Numbers at a glance, changes in seconds | Dashboard with plain numbers, every setting in one place, works on a phone |
| **The team** (kitchen and delivery) | Hands full, several orders at once, a phone or a tablet on the table | What to make, until when, what to write on it | Orders sorted by due time, one button for the next step, printed slip |

---

## 4. The journey

The client named this as the most important part. The whole path can be clicked through in [design/preview.html](design/preview.html). Page details are in [PAGES.md](PAGES.md).

```mermaid
flowchart LR
  A[Arrive] --> C[Home<br/>four boxes take turns]
  A -->|came with a link| E
  C -->|Sign in, for<br/>whoever wants to| L[Google, Apple<br/>or guest] --> C
  C --> E[One chocolate<br/>price, name, gift]
  C --> S[Shop<br/>all of them, with plus and minus]
  S --> E
  S -->|See cart| F
  E -->|Add to cart| F[Cart]
  F -->|Continue shopping| S
  F --> G[Checkout<br/>delivery or pickup,<br/>when, where, who, how]
  G -->|cash| I[Order page]
  G -->|card| H[Card page] --> I
  I --> J[Delivered<br/>or picked up]
  J --> K[My orders,<br/>or one row on the home stage:<br/>order again]
  K --> F
```

### What the customer asks at each step, and our answer

| Step | The question in their head | Our answer | What must not happen |
|---|---|---|---|
| Arrive | What is this? | One box, one sentence, one price. Nobody is asked anything. Four boxes take turns by themselves, slowly, and can be stopped | A popup, a banner, a wall of text |
| Look around | What do they have and what does it cost? | One page like a printed card: all of them with prices, and "Add" for whoever knows already what they want | Hunting for prices, categories and filters nobody needs |
| Choose | Is it right, and when can I have it? | 15 pieces, one price, "Delivery takes at least 24 hours" with the earliest time, and the allergens, before the button | A price that changes later. Finding out about the 24 hours at the checkout |
| Make it personal | Can I add a name? | The name appears in the chocolate while typing | Extras already ticked |
| Cart | What is in it, and what will it really cost? | All items at a glance, and one total with delivery. "2 more boxes and delivery is free" | One item visible and the rest hidden behind amounts |
| Checkout | Will I have it in the right place at the right time? | One page: delivery or pickup, then the date, then the rest. The earliest time is chosen already | An account being forced, typed text being lost, a time that is refused only at the end |
| Pay | Is it safe, did it work? | One press, one order. A failed card leads to "Try another card" or "Pay cash instead" | Two orders after a double click |
| Wait | Where is it? | The order page updates by itself. Email, and a notification if they want one | Having to call |
| Come back | Do they remember me? | Past orders on this phone, also without an account. With one, codes and a checkout that is filled in. "Repeat last order" | Starting from zero |

### The owner's day

1. **Morning.** Orders, sorted by when they are due. Because everything is ordered a day ahead, the list for today is complete. Texts to write in chocolate are shown in large letters. "Start preparing".
2. **During the day.** A new order appears by itself, with a sound if wanted. "Send out", or "Mark as ready" for a pickup, tells the customer automatically.
3. **When something runs low.** The dashboard says "The Saffron Box: 4 left". One click leads to the page where all stock stands together.
4. **When something changes.** New price, new photo, new chocolate: edit, save, visible in the shop at once.
5. **Evening.** Sales today, most ordered, what needs attention tomorrow.

---

## 5. Scope

### In the first release

Everything marked **M** in [REQUIREMENTS.md](REQUIREMENTS.md). In short:

- **Shop:** home with four boxes that take turns · sign in with Google or Apple, or order as a guest · all chocolates on one page, with plus and minus · item with name in chocolate, ribbon and card · cart · checkout with delivery or pickup, day and time · cash, and card as a demonstration · order page with live status · account with orders and codes · about and legal pages.
- **Admin:** dashboard · orders · clients · stock · chocolates with photos · discount codes · settings (delivery, pickup, times, extras, shop, team) · export to Excel.
- **Everywhere:** Arabic and English, light and dark, every screen size with phones first, emails and browser notifications.

What was planned once and removed because the shop has six items is listed in [REQUIREMENTS 6](REQUIREMENTS.md#6-left-out-on-purpose).

### Not in the first release

| Idea | Why not now | Prepared? |
|---|---|---|
| Real card payments | Needs the gateway's credentials | Yes. One file to write, Phase 7 |
| **Compose your own box** | The strongest idea for later, but it needs its own design and stock per single chocolate | No |
| WhatsApp messages sent automatically | Needs a business account and usually costs per message | Yes. Notifications have channels. A WhatsApp link is included from the start |
| Reviews | An empty review list hurts a new shop, and reviews need moderation | No |
| Wish list, loyalty points | Only useful with regular customers | No |
| "Tell me when it is back" | Useful once stock runs out regularly | Browser notifications exist |
| Stock filled up automatically every morning, stock history | Depends on how the kitchen works | No |
| Cart shared between devices | Signed-in customers rarely switch in the middle | The cart can move to the database |
| A larger range with categories and search | Six items need neither | The database holds any number. From about 12 items on, the pages need them |
| Visitor statistics | Would need consent and a cookie banner | No |
| Two-step sign-in for the team | Recommended before real customers use the shop | Yes, a Better Auth plugin, Phase 7 |

**Excluded by the client:** table reservations. Pickup was excluded at first and came in on 2026-12-28.

---

## 6. Assumptions

Decided by us so that the work can go on. **They are not questions for the executor: build them as written.** Each can still be changed; the last column says until when that is easy. Those marked **ask** are put to the client again, see [HANDOFF](HANDOFF.md#open-questions-for-the-client).

| # | Assumption | Why | If it is different | Easy until |
|---|---|---|---|---|
| A-01 | "Message on the cake" became **a name in chocolate** on the boxes where the owner allows it (in the samples the four of the landing page), up to 20 characters, free | The same wish, in chocolate | One switch per item | Any time |
| A-02 | **A box counts as one item** for free delivery, not as 15 | "More than 3 items" counts what is in the cart | See the note below | Any time |
| A-03 | One discount code per order. It reduces chocolates and extras, **not the delivery fee**. **Confirmed on 2026-12-29.** The brief said "from the total order". Example: chocolates 202.50, delivery 30, code 10%. We take off 20.25. On everything it would be 23.25 | Usual practice, and delivery costs the shop money | One function | Phase 3 |
| A-04 | Customers can cancel until preparation starts. **Confirmed on 2026-12-29** | Fair to both sides | One rule | Phase 3 |
| A-05 | **Sending a gift before the card gateway works:** the person receiving it is asked to pay, and the checkout says so. **Confirmed on 2026-12-29** | Cash is the only way to pay until then | A sentence instead of the option | Phase 7 |
| A-06 | Prices include 5% VAT. "Tax Invoice" appears once a tax number is entered | Usual in the UAE for shop prices | A setting | Phase 6 |
| A-07 | Times 10 am to 1 pm, 1 to 4, 4 to 7, 7 to 10 pm, at most 12 deliveries each, up to 30 days ahead | Placeholder | Settings in the admin | Any time |
| A-08 | Active emirates: Dubai, Sharjah, Ajman | Placeholder | A switch in the admin | Any time |
| A-09 | A card order holds its items for 30 minutes | Enough to pay, short enough to sell them to someone else | A constant | Any time |
| A-10 | At most 3 unfinished cash orders per phone or email | Protects against fake orders | A constant | Any time |
| A-11 | Staff see the total of a single order, because they collect cash, but never revenue | "Staff: no prices, no revenue" taken as "no business figures" | Hide it from staff | Phase 4 |
| A-12 | No marketing emails and no visitor tracking in the first release, so no cookie banner | Simpler, and more elegant | Needs consent handling | Phase 6 |
| A-13 | Each box turns after 4 seconds on the landing page | **The client's wish of 2026-12-30,** 40% less than the 6.5 seconds before. Long enough to read a name and one short sentence, and there is a pause button | One value, in `boxes.css` | Any time |
| A-14 | Names, sentences, prices, allergens and shelf life of the six items are placeholders | We do not know the recipes | Entered in the admin | Phase 7 |
| A-15 | All other rules marked **A** in [REQUIREMENTS 2](REQUIREMENTS.md#2-business-rules) | | | |
| A-16 | **There are several branches** (the client, 2026-12-29). They share one stock and the same times, and the kitchen brings each order to its branch. The samples have three invented ones | Said by the client, stock and times confirmed | Own stock per branch: the stock page, the editor and every sale would have to know the branch | Before P3A-02 |
| A-17 | **A pickup needs 24 hours too**, and uses the same times of the day as a delivery. **Confirmed on 2026-12-29** | The kitchen needs its time either way | A number in the settings for the hours. Own opening hours would be more work | The hours any time |
| A-18 | The 24 hours count until the **beginning** of the chosen time. Ordered at 2 pm, the earliest is 4 pm to 7 pm tomorrow | Otherwise the driver could be at the door after 21 hours | One function | Phase 3 |
| A-19 | Whoever picks up needs the order number, nothing else. No time limit after which an uncollected order is given up | The team knows its customers better than a rule | A sentence | Any time |

> **A-02 has become simple.** As long as there were small packs and large boxes, four small ones for 216 AED would have travelled for free while one box for 240 paid 30. Now every item is a box of 15 pieces at a similar price, and the rule as given is fair: from the 4th box on, delivery is free.

---

## 7. Confirmed decisions

Stated in the brief or answered on 2026-12-27 and 28. Where two answers differ, the newer one stands here.

| Topic | Decision |
|---|---|
| Business | Luxury chocolate, UAE, dirhams. Delivery, **and pickup without a fee** (2026-12-28), **at one of several branches** that share one stock and the same times (2026-12-29). No reservations |
| **Range** | **Six items, all of them boxes of the same size: 15 pieces** (2026-12-28). Four of them stand on the landing page and take turns by themselves, with a timer and an animation for leaving and arriving |
| **Cart** | Shows the items, not the amounts. All of them at a glance, one total |
| Entry | Google, Apple or guest. Guests give email and phone at checkout, not before |
| Items | One price and one stock each, a name in chocolate, paid extras |
| **Delivery time** | **A day and a time, never earlier than 24 hours after ordering**, because it takes that long. The shop says so, and the forms check it (2026-12-28) |
| Delivery fee | 30 AED in all active emirates, free with more than 3 items, **none for a pickup**. Quantities count, extras do not |
| Discount codes | Listed on the account, or typed at checkout. They reduce chocolates and extras, not the delivery fee (2026-12-29) |
| Cancelling | By the customer until preparation starts (2026-12-29) |
| Gifts paid in cash | Allowed. The checkout says that the person receiving it pays (2026-12-29) |
| Messages | Email and website push notifications |
| Payment | Cash, at the door or at the branch, and card. The card page is a demonstration until the gateway's details arrive |
| Team | Owners do everything. Staff handle orders and stock only |
| **Phones** | **The mobile layout is the most important thing, because most customers will use a phone** |
| Languages and themes | Arabic and English with right-to-left layout, light and dark mode, every screen size |
| **Light and dark** | **Approved on 2026-12-28.** Light mode: bright white chocolate with ribbons of milk chocolate flowing through it. Dark mode: dark chocolate |
| Look | Still items on a moving background, inspired by Cartier's site. Simple, not crowded, elegant, a glassy look of its own. No pills around numbers, nothing that looks machine-made |
| Technology | Production level with the simplest and cleanest architecture. In Docker, local database first, movable later. Very secure, edge cases covered, ready for many people at once |
| Way of working | An executor agent builds phase by phase. A reviewer agent checks each task, one or two rounds. Feedback goes through an independent agent first |
| **First feedback** (2026-12-30) | Nobody is asked to sign in on arrival, "Sign in" stands at the top · the boxes always stay · light mode first · a way back on every page · a page "Shop" with plus and minus · "My orders" for guests too · an admin in the look of the shop, its dashboard in cream cards · orders can be found, sorted, filtered and cancelled for a caller. All of it: [FEEDBACK](FEEDBACK.md) |

---

## 8. What we need from the client

Nothing here stops the work before the phase named. Everything runs with placeholders until then.

| What | Needed for | Until then |
|---|---|---|
| One iPhone and one mid-range Android phone in the same Wi-Fi, for half an hour | End of Phase 1, then at every gate | Nobody has seen the moving ground on a real phone |
| **Names and addresses of the branches**, in both languages | Phase 7 | Three invented ones in the samples, on the client's word. Without a branch the shop offers delivery only |
| Google sign-in details (a free Google Cloud project, steps in [HANDOFF](HANDOFF.md#for-the-client-google-sign-in)) | Phase 7, any time before if they like | A demo sign-in on this PC |
| The six real items: names, prices, allergens, shelf life, in both languages | Useful from Phase 2, required for Phase 7 | Six sample items |
| **Photos without background**, see the [photo guide](DESIGN.md#photo-guide-for-the-owner) | Useful from Phase 2, required for Phase 7 | Ten rendered pictures |
| Emirates, delivery times, orders per time, who drives | Useful from Phase 3 | A-07, A-08 |
| **Phone, WhatsApp, email**, and who answers them when | **Before opening, without exception** | +971 4 000 0000 and `hello@example.com`, on the client's word of 2026-12-30: "put anything rn" |
| Final name and logo | Phase 7, earlier is better | LAYL / ليل |
| Domain, server or hosting, email sending service | Phase 7 | This PC |
| Apple Developer membership (paid, yearly) | Phase 7 | The Apple button stays hidden |
| Card gateway account | Phase 7. Approval can take a while, so apply early | Cash, and the demonstration |
| Tax number, trade licence, terms, refund and privacy texts, checked by an adviser | Phase 7 | Marked drafts |

---

## 9. Risks

| Risk | Effect | Answer |
|---|---|---|
| Photos come with backgrounds or in different light | The still piece on the moving ground is the whole idea; without cut-outs it is lost | Photo guide, automatic framing, and a decent look for normal photos. Best answer: one photographer, one afternoon, one set-up |
| **Safari on the iPhone behaves differently from every test tool.** Since iOS 26 it colours its own bars by itself and can leave fixed bars in the wrong place after typing | The most important button sits where nobody expects it | Bars that belong to the page instead of floating over it, a real iPhone from Phase 1 on, WebKit in the automatic tests |
| **Visitors from Instagram and TikTok** stay inside those apps, where Google refuses to sign in | A dead end on the first tap | Guest first there, and one line how to open the page in Safari or Chrome (`FR-ENT-08`) |
| The moving ground is heavy for old phones | Slow, warm phones | Low resolution, 30 pictures a second, pauses out of sight, freezes on slow devices, can be switched off. **Still to be tested on a real mid-range phone** (P1-13), so far only slowed down in a browser |
| Chocolate melts on the way in summer | Bad deliveries, whatever the software does | Cool transport and realistic windows. To be settled with the driver before launch |
| The gateway or Apple takes weeks to approve | Launch waits | Launch with cash and Google. Both are switches |
| Emails land in spam | Customers think the order failed | A real sending service with a verified domain. The order page never depends on email |
| Fake cash orders | Wasted chocolate | Limits per phone and email, UAE mobile required, the team can call first |
| This PC as the server | The shop is offline when the PC is off | Fine for building and showing. Real customers need a server (Phase 7) |
| Arabic texts sound translated | The Arabic half of the customers feels second | Written as Arabic from the start. A native speaker reads every text aloud in Phase 6 |
| The look comes too close to Cartier | Embarrassing, and a legal risk | We took one idea. No colours, texts, photos or layouts of theirs, see the "Don'ts" in [DESIGN.md](DESIGN.md#6-dos-and-donts) |

---

## 10. Sources

**Design direction.** Cartier's own site refuses automated visits, so it was not opened. The direction rests on the client's description and on public galleries and case studies: [Awwwards, Cartier Watches and Wonders 2026](https://www.awwwards.com/sites/cartier-watches-wonders-2026) and [2025](https://www.awwwards.com/sites/cartier-watches-wonders-2025), [14islands on Cartier](https://www.14islands.com/work/cartier), [Baymard's usability benchmark of Cartier](https://baymard.com/ux-benchmark/case-studies/cartier). For chocolate: [Maison Cacao](https://awwwards.com/sites/maison-cacao), [Mode Chocolate](https://www.awwwards.com/sites/mode-chocolate), [Max Chocolatier](https://www.awwwards.com/sites/max-chocolatier-webshop), [Whittaker's](https://www.akqa.com/work/whittakers/a-website-you-can-taste/).

**Price level of the placeholders.** Public delivery menus in Dubai: [Pierre Marcolini](https://deliveroo.ae/en/menu/dubai/al-barsha-1/maison-pierre-marcolini-moe), [Läderach](https://deliveroo.ae/en/menu/Dubai/al-barsha-1/laderach-chocolatier-suisse-moe).

**Rules and tools.** [UAE design system, dirham symbol](https://designsystem.gov.ae/docs/patterns/currency-symbol), [Docker Desktop on Windows](https://docs.docker.com/desktop/setup/install/windows-install/), [Docker's licence terms](https://docs.docker.com/subscription/desktop-license/), [WSL](https://learn.microsoft.com/en-us/windows/wsl/install), [Better Auth, Sign in with Apple](https://www.better-auth.com/docs/authentication/apple).

**Phones.** Mostly reports of developers, not official statements of Apple. To be confirmed on a real iPhone (P1-13), nobody has done it yet.
- Safari on iOS 26 ignores `theme-color` and colours its bars by itself: [Apple forum](https://developer.apple.com/forums/thread/801239), [Ben Frain](https://benfrain.com/ios26-safari-theme-color-tab-tinting-with-fixed-position-elements/), WebKit reports [301756](https://bugs.webkit.org/show_bug.cgi?id=301756) and [302272](https://bugs.webkit.org/show_bug.cgi?id=302272).
- Fixed bars in the wrong place after typing or below the new bars: Apple forum [800125](https://developer.apple.com/forums/thread/800125) and [800798](https://developer.apple.com/forums/thread/800798), WebKit report [292603](https://bugs.webkit.org/show_bug.cgi?id=292603).
- Google refuses sign-in inside other apps: [Google's announcement](https://developers.googleblog.com/en/upcoming-security-changes-to-googles-oauth-20-authorization-endpoint-in-embedded-webviews/), [Auth0's explanation](https://auth0.com/blog/google-blocks-oauth-requests-from-embedded-browsers/), [the error in practice](https://community.auth0.com/t/google-social-error-for-web-login-from-embedded-browsers/110494).
