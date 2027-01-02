---
name: LAYL (placeholder name)
description: The chocolate stands still. The same chocolate, still liquid, moves around it.
colors:
  paper: "#ffffff"
  tile: "#faf5ee"
  line: "#eadfd4"
  field: "#8f7767"
  ink: "#24130c"
  muted: "#6b564a"
  button: "#35190f"
  button-hover: "#54301f"
  on-button: "#ffffff"
  ok: "#2c6a41"
  warn: "#875100"
  danger: "#a8201a"
  chart: "#86421f"
  step-1: "#cf9c6c"
  step-2: "#b0703f"
  step-3: "#7a3c1c"
  step-4: "#35190f"
  dark-paper: "#0f0907"
  dark-tile: "#19100d"
  dark-line: "#33261f"
  dark-field: "#8d7a71"
  dark-ink: "#f5ece5"
  dark-muted: "#b8a79e"
  dark-button: "#f5ece5"
  dark-button-hover: "#ffffff"
  dark-on-button: "#1d110d"
  dark-ok: "#8fcf9f"
  dark-warn: "#e6b45c"
  dark-danger: "#f3968a"
  dark-chart: "#cf8656"
  dark-step-1: "#734327"
  dark-step-2: "#a0633b"
  dark-step-3: "#cf8656"
  dark-step-4: "#f0d6bd"
  air: "#fffaf3"
  pane: "#fffcf7"
  solid: "#fffaf4"
  dark-air: "#0e0603"
  dark-pane: "#140906"
  dark-solid: "#170b08"
typography:
  display:
    fontFamily: "Bodoni Moda, Amiri, serif"
    fontSize: "clamp(2.7rem, 1.2rem + 4.6vw, 5.8rem), on phones clamp(2.1rem, 10.4vw, 2.7rem)"
    fontWeight: 400
    lineHeight: 1.06
    letterSpacing: "-0.012em"
  headline:
    fontFamily: "Bodoni Moda, Amiri, serif"
    fontSize: "clamp(2rem, 1.4rem + 1.7vw, 3rem)"
    fontWeight: 400
    lineHeight: 1.06
  title:
    fontFamily: "Bodoni Moda, Amiri, serif"
    fontSize: "1.42rem"
    fontWeight: 400
    lineHeight: 1.2
  body:
    fontFamily: "Hanken Grotesk, IBM Plex Sans Arabic, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Hanken Grotesk, IBM Plex Sans Arabic, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 500
    lineHeight: 1.5
rounded:
  none: "0px"
spacing:
  gutter: "clamp(18px, 4vw, 60px)"
  section: "clamp(72px, 9vw, 132px)"
  tile-gap: "3px"
  header: "76px"
  header-phone: "60px"
  slab: "clamp(400px, 35vw, 500px)"
components:
  button-primary:
    backgroundColor: "{colors.button}"
    textColor: "{colors.on-button}"
    rounded: "{rounded.none}"
    padding: "0 30px"
    height: "54px"
  button-primary-hover:
    backgroundColor: "{colors.button-hover}"
  button-quiet:
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0 30px"
    height: "54px"
  field:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0 14px"
    height: "52px"
  tile:
    backgroundColor: "{colors.tile}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
---

<!-- Written before any app code exists. Every value comes from docs/design/preview.html, which the client approved on 2026-12-28. Correct this file when the code proves something wrong, and keep the rules. -->

# Design System: LAYL (placeholder name)

> **The look will change after Phase 7,** the owner does not like it (2027-01-02, [HANDOFF](HANDOFF.md#the-look-will-change)). Until a new one is approved, this one stays exactly as it is.

> **Approved by the client on 2026-12-28.** *"I like this new bright one, so save the other as dark mode and this as light mode."* The look is decided. **Build it, do not redesign it.** What may still happen is that things are taken away.

**See it first:** open [design/preview.html](design/preview.html) in a browser (fonts need internet), **in a window of 390 × 664**. The strip at the top switches page, language, light and dark. It decides how things look and move, [PAGES.md](PAGES.md) decides what is on a page. Copy the look, not the markup. How the design got here is in [design/UX-LOOPS.md](design/UX-LOOPS.md).

**Where to find what in the preview** (one file, about 600 lines):

| Need | Command |
|---|---|
| All styles | `sed -n '/<style>/,/<\/style>/p' docs/design/preview.html` |
| The shader | `sed -n '/^const FS=/,/^const hex/p' docs/design/preview.html` |
| Colours of the grounds | `sed -n '/^const GROUNDS=/,/^const NAMES/p' docs/design/preview.html` |
| The engine of the moving ground | `sed -n '/^const Ground=/,/^\/\* ── The cart/p' docs/design/preview.html` |
| The turn of the boxes | `sed -n '/^let moving=/,/^const seen=/p' docs/design/preview.html` |
| One page | `grep -n '^const cart=' docs/design/preview.html`, the same with `home`, `item`, `checkout`, `pay`, `order`, `account`, `stock`, `editor` … |
| Dirham symbol, icons | `grep -n '<symbol' docs/design/preview.html` |

## 1. Overview

**Creative North Star: "Set and Molten"**

A finished chocolate stands perfectly still. The same chocolate, still liquid, moves slowly around it. The client asked for a look like Cartier's website: *still items on a moving background*. This is that idea, told with the one material this shop sells. Nobody else can use this background, because it is the product.

Four wishes of the client decide everything else: **simple and not crowded, elegant, a glassy look that is not the usual one, and the phone comes first.**

**Light mode is white chocolate, with ribbons of milk chocolate or fruit running through it.** Bright, warm, clearly chocolate. **Dark mode is dark chocolate.** The words, the buttons and the glass follow: bitter-chocolate ink on cream, or ivory on near-black. Switching melts one into the other.

### Two worlds

| | **Stage** | **Paper** |
|---|---|---|
| For | Showing a chocolate | Reading, choosing, typing |
| Where | Top of the home page, sign-in, item, cart, order status | The tiles, the Shop page, checkout, account, text pages, the pages of the admin |
| Colour | The colour of the chocolate | White (or near-black), no colour of its own |
| Movement | The ground flows, the piece stands still | Nothing moves |
| Glass | One slab | None |

A page may have a stage at the top and paper below, never side by side. **Both use the same ink and the same button**, so no component has to know where it stands.

### The rule everything follows

**One chocolate, one slab of glass, one message at a time.**

- The slab always holds "what you need now": the boxes, item, cart, order status, signing in. **On the first page nothing ever takes the place of the boxes:** whoever has ordered finds one quiet row on top of the glass there, 44 px high, with a hairline below it (`.mine`). When the cart opens, it takes the place of the item slab. Nothing pops up over anything else.
- Generous empty space. When in doubt, remove something. There are six items; nobody needs help to find one.
- The photos sell. The interface steps back.

### Phone first

Most customers hold a phone in one hand. Every page is designed there first and then given more room, never the other way round.

```
Home                One chocolate       Cart                Checkout
┌───────────────┐   ┌───────────────┐   ┌───────────────┐   ┌───────────────┐
│= LAYL Sign in▯│   │ ← =  LAYL   ▯ │   │ ← =  LAYL   ▯ │   │ Back    LAYL  │
│The Evening Box│   │               │   │┌─────────────┐│   │ Checkout      │
│  one sentence │   │     piece     │   ││Your cart    ││   │ 2 boxes   Show│
│               │   │    ○  ○  ○    │   ││1 more and …_││   │[Delivery 30  ]│
│               │   │┌─────────────┐│   ││▫ name    175││   │[Pickup   Free]│
│     box       │   ││ Name        ││   ││  ribbon −1+ ││   │ When should   │
│               │   ││15 pieces 165││   ││▫ name    140││   │ it arrive?    │
│┌─────────────┐│   ││ 24 hours …  ││   ││         −1+ ││   │ ◉ Tomorrow …  │
││━━ ── ── ── ⏸││   ││ Make a gift+││   │├─────────────┤│   │ ○ A day and … │
││ 165   [See] ││   │├─────────────┤│   ││500[Checkout]││   ├───────────────┤
│└─────────────┘│   ││−1+ [Add 165]││   ││ Continue sh…││   │ 353 [Place…]  │
└───────────────┘   └┴─────────────┴┘   └┴─────────────┴┘   └───────────────┘
```

- **The One Bar Rule.** The next step always waits in the same place: a bar at the lower edge, in reach of the thumb. Home: price and "See it". Shop: total and "See cart", as soon as something is in it. Item: quantity and "Add to cart 165". Cart: total and "Checkout". Checkout: total and "Place order". Card: total and "Pay".
- **The First Screen Rule.** Before anything is scrolled, a page answers its first question. The piece takes the space that is left, never the other way round.
- **The Items First Rule.** In the cart the items are the page. Four rows must be visible at 390 × 664. Amounts are explained once, at checkout, not in the cart.
- **Real sizes.** A phone with 390 × 844 points shows only 390 × 664 of a page while the browser's own bars are visible. Design for 390 × 664 and 360 × 600. Use `svh`, never `vh`.
- The header leaves while reading on and returns with the first move upwards.
- Hover does not exist here. What it does on a computer happens on a phone by itself (the row of tiles in the middle of the screen comes alive) or not at all.

### Layout of a stage on wide screens

```
Hero (home)                     Item, sign-in, order            Cart
┌───────────────────────────┐   ┌───────────────────────────┐   ┌───────────────────────────┐
│  menu      LAYL     cart  │   │  menu      LAYL     cart  │   │  menu      LAYL     cart  │
│      The Evening Box      │   │               ┌──────────┐│   │               ┌──────────┐│
│       one sentence        │   │               │          ││   │               │ items    ││
│                           │   │    piece      │  slab    ││   │    piece      │ …        ││
│           box             │   │               │          ││   │               ├──────────┤│
│┌─────────────────────────┐│   │               │          ││   │               │ total    ││
││Evening Rose Garden Saf ⏸││   │               └──────────┘│   │               └──────────┘│
└───────────────────────────┘   └───────────────────────────┘   │                           │
                                                                └───────────────────────────┘
```

- In Arabic everything is mirrored: slab on the left, piece on the right.
- The piece stands in the middle of the space the slab leaves free. The ring in the liquid starts exactly where it stands.
- The hero title sits on the calm upper part, where the liquid is out of sight, so it needs no box behind it, only a veil of `air` that nobody notices.
- The cart is as high as its content and hangs under the header. It grows downwards, at most to the lower edge of the window; then its list scrolls.

### Screen sizes

| Width | Changes |
|---|---|
| up to 599 px | **The starting point.** One column. The slab stands on the lower part of the stage, 8 px from the edges. Grid with 2 columns, delivery and pickup side by side, days in 3 and times in 2 columns. Header: arrow back, menu, wordmark, bag. The four boxes are lines without names |
| 600 to 900 px | The same with more room |
| 901 to 1199 px | Slab beside the piece, at least 400 px wide. Grid with 3 columns |
| 1200 px and more | Full layout, the names of the boxes stand above their lines |

- **On its side** a phone is only 340 px high. The stage keeps at least 430 px and scrolls, small photos stand in a column at the start side, the sentence under "Welcome" disappears.
- **320 px** must work. The First Screen Rule counts from 360 px on.
- At 400% zoom (less than 300 px of height) bars stop sticking, otherwise they would cover the page.
- **Text at 200%** must work too, so letters and the width of cells are measured in `rem`. A stage grows with what stands on it, a button is never narrower than its longest word, and a bar without room for everything goes into two lines.

Check every page on phones (320 × 256, a computer at 400% zoom, 320 × 480, 360 × 600, 390 × 664, 430 × 740, on its side 844 × 340), then on small tablets and opened folding phones (600 × 960), tablets (820 × 1106), the smallest window with the wide layout (901 × 600) and computers (1024 × 768, 1280 × 800, 1440 × 900, 1920 × 1080, 2560 × 1440), in both languages. `npm run test:layout` does it, at 390 and 1440 in both modes.

### Motion

Two things move by themselves: the liquid, and on the home page the boxes that take turns. Everything else moves once, as an answer.

| Moment | Movement |
|---|---|
| Any stage in view | The ground flows: slow folds, faint rings around the piece, in light mode a ribbon of colour. One full change takes about a minute |
| **The boxes take turns** | See [below](#the-turn-of-the-boxes) |
| Another photo of an item is chosen | The same sinking and rising, without a change of colour |
| A tile is reached (mouse, keyboard; on touch the row in the middle of the screen) | Its ground fades in over 0.7 s. Leaving reverses it |
| Light or dark is switched | The whole page melts over in 0.6 s (a view transition) |
| Scrolling down, then up (phone) | The header leaves, then returns |
| A button is pressed | It gives way a little (98.5%) |
| Opening an item from a tile or from the hero | The piece keeps its place on the screen and travels to the stage (React `ViewTransition`, 0.8 s) |
| Add to cart | One ring spreads from the piece through the liquid (0.9 s), then the cart slab slides in |
| The big box pressed | One ring, while its page opens |
| Pointer over a stage | The light on the liquid follows a little |
| Button hovered (only where hovering exists) | One line of light crosses it |
| Loading | From page to page a thin line runs through what was pressed. Parts that come later: the same line of light crosses shapes of the exact final size |

The browser's Back button shows the earlier page without any of this, at the place where one was. At once, or as soon as the server has answered if the open page has asked for new prices meanwhile. React leaves history alone on purpose, so that the scroll position and typed text return correctly.

Curve: `cubic-bezier(.22, 1, .36, 1)`. Nothing bounces, floats, spins or follows the scroll.

#### The turn of the boxes

The client's wish: *"they should shuffle or circle in between them with a timer and with a loading and offloading animation."* This is the only thing in the shop that changes without being asked. It is allowed here, because every visitor can stop it.

| Time | What happens |
|---|---|
| 0 to 4 s | The box stands still. The line under it (or under its name) fills up: that line **is** the clock, a CSS animation, 3 px on a waiting line of 1 px, on the phone as well as on the laptop. Whenever it is full the next box comes, there is no second timer |
| 0 s of the turn | The words fade out (0.35 s). The box sinks: the picture moves down behind a waterline at about 77% of its height, 0.72 s, `cubic-bezier(.55, 0, .85, .5)` |
| 0.26 s | A ring runs through the liquid from where it stood |
| 0.62 s | The next name and sentence come in (0.7 s) |
| 0.68 s, and only when the next picture is loaded and decoded | The liquid melts into the colour of the next box. A second ring. The next box rises out of it, 1.15 s |
| about 1.85 s | It stands. The next line begins to fill |

- **It waits** while the stage is less than 35% in view, the tab is hidden, the phone menu is open, another page is on its way, the mouse rests on the shelf, a finger is on the stage, or the keyboard focus is in the shelf. The clock pauses, it does not start anew.
- **It does not wait for a photo.** A box whose photo has not arrived is passed over and asked for again. Is no other one there, the box on the stage stays and its line begins anew.
- **It never runs** with "Stop the movement", with reduced motion, after the pause button, or in screenshots with `?at=`.
- **A tap on a line or a swipe** starts the same turn to that box at once. **During a turn the last choice counts:** whoever taps the second line and then the fourth sees the fourth. Before the next box has come up it takes its place, later it follows.
- **Price and "See it" always belong to the box one sees.** When the clock turns, they change as soon as the next box rises. When somebody has chosen a box, they lead to it at once.
- **Whoever comes back** from a chocolate finds the box from which they left, not the first one.
- **Reduced motion:** the pictures change without any movement, only by tap or swipe.
- Behind the slab of `/sign-in` the same turn runs without lines and words.
- All four texts stand in the same grid cell, so nothing jumps when a name takes two lines.

**The Still Piece Rule.** While it stands, a chocolate never moves, scales, floats or turns. It moves only when it leaves or arrives: down into the liquid, up out of it, never sideways, never fading.

**The Off Switch Rule.** "Stop the movement" sits in the footer and in the phone menu, the pause button beside the lines. Both work at once and are remembered (WCAG 2.2.2). With `prefers-reduced-motion` the ground is one still picture and all transitions are gone. Nothing in the shop may depend on movement being seen.

## 2. Colors

The interface has no colour of its own. Colour comes from the chocolate. All tokens for both modes are ready in [globals.css](../src/app/globals.css).

### Primary
- **Ink** (`ink`) for text, **Button** (`button`): bitter chocolate, a trace warmer than the ink. On paper, on the stage and on the glass the same. In dark mode both turn into warm ivory with dark letters on it.

### Neutral
- **Paper** (`paper`): the page. Pure white, never cream. Near-black with a trace of brown in dark mode.
- **Tile** (`tile`): the floor under each chocolate in the grid, the cards of the dashboard, empty states, the open order in the list of the admin.
- **Line** (`line`) for dividers, **Field** (`field`) for borders of inputs and quiet buttons, **Muted** (`muted`) for secondary text.

### On the stage
- **Air** (`air`): the calm distance above the liquid, and the soft veil behind words that stand directly on it.
- **Pane** (`pane`): the tint of the glass, 46% in light mode, 36% in dark mode, 60% on phones where the cart covers a chocolate.
- **Solid** (`solid`): the bar at the lower edge of a slab, and the whole slab where a browser cannot draw glass.

### The grounds

Four, each twice. The owner chooses one per item, by name, and never has to think about modes. Light mode has two more colours than dark mode: the shaded side and the colour of the ribbon.

| Name | Light: folds, body, light, distance, ribbon shade, ribbon | Dark: folds, body, light, distance |
|---|---|---|
| Chocolate, شوكولاتة (`PLAIN`) | `#ead6bd #fff5e9 #4c4c4c #fffaf3 #7a3f1d #c58755` | `#0d0504 #2c130b #ffd8bf #050202` |
| Raspberry, توت (`RASPBERRY`) | `#edd5ca #fff4ed #4c4c4c #fffaf6 #8a3a43 #c98d89` | `#21030a #7a112c #f0929a #0e0104` |
| Pistachio, فستق (`PISTACHIO`) | `#dfddbb #fbfaec #4c4c4c #fdfdf6 #66752f #acb573` | `#10170a #4d5f2b #eef3c8 #070a04` |
| Saffron, زعفران (`SAFFRON`) | `#ecd6ae #fff6e4 #4c4c4c #fffbf2 #a3581a #d79c52` | `#331202 #a8580f #ffe2ae #150801` |

Without WebGL a CSS gradient stands in for each: `radial-gradient(90% 70% at 50% 62%, <g2>, <g1>)`.

| | Light: g1, g2 | Dark: g1, g2 |
|---|---|---|
| Chocolate | `#fffaf3 #e8c9a8` | `#0d0504 #2c130b` |
| Raspberry | `#fffaf6 #ecc6c1` | `#21030a #74102a` |
| Pistachio | `#fdfdf6 #d5dab0` | `#10170a #46572a` |
| Saffron | `#fffbf2 #efcd98` | `#331202 #9a5212` |

A new ground needs all of these values, and `npm run test:glass` must stay green with it.

### States
**Ok**, **warn** and **danger** are used for text and small icons, always together with words, never as coloured boxes. "New" and "Most ordered" are good news and stay ink.

### Measured contrast (WCAG AA needs 4.5 for text, 3 for borders)

| Pair | Light | Dark |
|---|--:|--:|
| ink on paper | 17.9 | 17.0 |
| ink on tile | 16.5 | 16.1 |
| muted on paper | 6.9 | 8.5 |
| muted on tile | 6.3 | 8.1 |
| text on a button | 16.2 | 15.8 |
| ok on paper | 6.5 | 10.9 |
| warn on paper | 6.5 | 10.4 |
| danger on paper | 7.3 | 9.0 |
| field border on paper | 4.2 | 4.9 |
| warn on tile | 6.0 | 9.9 |
| field border on tile | 3.9 | 4.6 |
| chart on tile | 6.9 | 6.4 |
| orders on tile, `step-1` to `step-4` | 2.2, 3.7, 7.8, 14.9 | 2.3, 3.9, 6.4, 13.4 |
| **text on the moving stage, glass and tiles, worst moment** | 4.54 | 4.54 |

The last row was measured in rendered pixels, over many moments of the movement, in both languages, four widths and with the longest name a chocolate can have. It has **little room**: whoever changes a ground, the glass or the place of a text runs `npm run test:glass`.

### Named rules
- **The Borrowed Colour Rule.** No coloured buttons, links, badges or backgrounds. If a page looks too plain, it needs a better photo, not a colour.
- **The One Ink Rule.** Text on a stage is ink at full strength. No grey, no gold, no 60% opacity. Secondary text there is smaller, not paler than 82%. Errors on the glass are ink too, with the icon and a 2 px border.
- **The Two Chocolates Rule.** Light mode never shows dark liquid as its floor, dark mode never white liquid. Nothing on a page may assume one of them.
- **The Tokens Only Rule.** Components use token names, never raw colour values. Emails and the shader's own table are the only exceptions.

## 3. Typography

**Display font:** Bodoni Moda for Latin, Amiri for Arabic, both 400
**Body font:** Hanken Grotesk for Latin and all digits, IBM Plex Sans Arabic for Arabic, in one stack

Bodoni has the strong contrast between thick and hairline strokes that jewellery houses use. Amiri was chosen out of nine Arabic fonts because its naskh has the same contrast. Hanken Grotesk comes first in the stack, so numbers look the same in both languages.

| Font file | Load on | Size |
|---|---|--:|
| Bodoni Moda with the `opsz` axis, latin | English | 45 KB |
| Hanken Grotesk variable, latin | both | 34 KB |
| Amiri 400, arabic | Arabic | 106 KB |
| IBM Plex Sans Arabic 400 and 500 | Arabic | 86 KB |

Ready in [layout.tsx](../src/app/[locale]/layout.tsx), including `adjustFontFallback: false`, without which a system font catches the Arabic letters first.

### Hierarchy

| Use | Font | Size | Weight |
|---|---|---|---|
| Hero title | Display | `clamp(2.7rem, 1.2rem + 4.6vw, 5.8rem)`, on phones `clamp(2.1rem, 10.4vw, 2.7rem)` | 400 |
| Page title | Display | `clamp(2.5rem, 1.6rem + 2.2vw, 3.7rem)`, on phones 2.3rem | 400 |
| Slab title | Display | `clamp(2.2rem, 1.4rem + 1.6vw, 3rem)`, on phones 2.05rem | 400 |
| Title of the cart | Display | 1.7rem | 400 |
| Section heading | Display | `clamp(2rem, 1.4rem + 1.7vw, 3rem)` | 400 |
| Checkout question | Display | 1.75rem | 400 |
| Name on a tile | Display | 1.42rem, on phones 1.14rem | 400 |
| Text | Body | 1rem, at most 42 characters on the slab, 65 elsewhere | 400 on paper, 350 on the stage (Arabic 400) |
| Labels | Body | 0.9375rem | 500 |
| Smallest allowed text | Body | 0.875rem (14 px) | 400 |
| Admin headings | Display | `clamp(2rem, 1.9rem + .4vw, 2.2rem)` and 1.42rem | 400 |

The class `display` in `globals.css` sets font, rhythm and the Arabic factor: `class="display [--fs:1.42rem]"`.

### Named rules
- **The Sturdy Hairline Rule.** Never leave Bodoni's optical size on automatic: its hairlines vanish on ordinary screens. `"opsz" 24` for headings (in the class `display`), `52` for the hero, `18` for the wordmark.
- **The Same Size to the Eye Rule.** Arabic display letters are drawn smaller. `--k` multiplies every display size by 1.1 in Arabic.
- **The Two Rhythms Rule.** Arabic needs more height: text 1.8 instead of 1.6, headings 1.32 instead of 1.06. Its letters also reach far below their line. Where a text follows directly, as in the admin, the heading has room below it (`0.25em`), and so has a client's name on an English page.
- **The Never in Arabic Rule.** No letter spacing, no italics, no capitals, no text broken into single letters.
- **The Steady Numbers Rule.** Prices, quantities and tables use `font-variant-numeric: tabular-nums`.
- **The Sixteen Rule.** Inputs are 16 px or larger, otherwise iPhones zoom in.
- **The Sentence Case Rule.** No words in capitals. The wordmark is the only exception.

## 4. Elevation

Paper is flat: no shadows, no rounded corners, thin lines only. Depth exists on the stage, and it comes from three real things: a floor of liquid, a piece standing on it, and a thick slab of glass in front.

### The slab

A thick pane with a polished bevel: clear glass over white chocolate, smoked glass over dark chocolate. It is not the frosted card everybody knows: the liquid behind it has no fine detail, so the pane can stay clear, and you see the chocolate flow through it.

The values are tokens (`--pane --smoke --see --bend --rim`), different in both modes and ready in `globals.css`. The two layers:

```css
.slab { position: relative; isolation: isolate; box-shadow: var(--drop); }
.slab::before, .slab::after { content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none; }
.slab::before {      /* the pane, with one soft reflection */
  background: linear-gradient(126deg, rgb(255 255 255 / .13), rgb(255 255 255 / .02) 30%, transparent 64%, rgb(255 255 255 / .06)), rgb(var(--pane) / var(--smoke));
  backdrop-filter: blur(var(--blur, 7px)) var(--see);
}
.slab::after {       /* the polished bevel, 3 px */
  padding: 3px;
  backdrop-filter: var(--bend);
  background: linear-gradient(126deg, var(--rim));
  mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
}
```

Compare with `.slab` in the preview when porting: it is the source.

| Slab | `--blur` | Why |
|---|--:|---|
| Welcome, item, order on wide screens, shelf | 7 px | Only liquid behind it: stay clear |
| The same on phones | 26 px | The piece passes behind it while scrolling |
| Cart | 30 px, on phones `--smoke: .6` | A whole chocolate can lie behind them |

### Where glass is allowed
1. One slab per stage.
2. The header while content scrolls underneath.
3. The sign-in of the team: one slab on the still picture. Its fields have paper of their own.

Nowhere else. No glass on tiles, dialogs, forms, the checkout or the pages of the admin.

### Technical traps
- **Never animate `opacity`, `filter`, `mask` or `clip-path` on a slab or on any parent of it.** The browser then stops showing what is behind it and the glass turns flat. Move it with `transform`. A page transition must not fade the slab either.
- `::before` and `::after` are siblings on purpose. Glass inside glass cannot see the page.
- Glass over plain white is only a grey box. No stage behind it, no glass.
- Give the bar at the lower edge the `solid` colour. Content scrolls under it.
- Without `backdrop-filter`, and with `prefers-reduced-transparency`, the slab becomes `solid`, and so does the header as soon as something scrolls underneath it.
- `scrollbar-gutter: stable` leaves an empty strip beside a stage. Do not use it.
- **High contrast mode** takes backgrounds and shadows away. So everything that has a shape is drawn with a border: frames, dots, ticks, the handle of a switch, lines. What is filled when it is chosen gets `Highlight` and `HighlightText` there, together with `forced-color-adjust: none`: without it the browser puts a plate behind the words, white on white.
- Do not use `light-dark()`: iPhones that stayed on iOS 16 do not know it. The two modes are two blocks of variables.
- **Two of our `@utility` on one element must not contradict each other.** Tailwind sorts them itself, so nobody knows which one wins. An exception belongs into the same utility and weighs more there, like `&:not([data-small])` in `table.css`.
- **A picture of a whole page can lose the sign of a price**, if its letters depend on the width of the window (`vw`): in Edge 3 of 64 pictures, and none when only the window was taken (**checked**). For such a picture the browser changes its window for a moment. People never see it. Look at the window before you search for a mistake.
- **Parts that are loaded when they are needed can fail to arrive.** With `next/dynamic` the whole page then breaks and the error page stands there, also without a connection (**checked**). So the phone menu catches it: nothing opens, the page stays, and the line "You are offline" says why. The next press tries again.
- **A link within the page leaves the focus behind** in Next.js, and does not even scroll when the address already is the same, for example "Shop" pressed for the second time. `focus-on-change.tsx` does both for every link.
- **When the device takes the graphics away and gives them back**, the old WebGL canvas says that it is well again, but whatever is copied from it is empty (**checked** in Edge). `gpu.ts` begins again with a new one. `WEBGL_lose_context` does not show this, the test ends the graphics process of the browser. A picture of the whole page (`fullPage`) makes the same happen.
- **In Safari a container that is new on a page is empty for a moment** (`container-type`): the page is so short then that it goes back to its top (**checked** in WebKit). Whatever becomes a container stays one, or brings the page back itself, as `HoldRow` does beside an open order.
- **After a dash a line may break, even before a space that cannot break:** "10 am –" and "1 pm" stood on two lines (**checked**). A word joiner (`\u2060`) between the two holds them together (`showTimes`).
- During a page transition the browser swallows clicks. `::view-transition { pointer-events: none }` lets them through; it is in `globals.css`.

**The turn of the boxes**
- `--sink` and `--water` are animated numbers, so they must be registered with `@property`. A browser that does not know it changes the pictures without movement, which is fine.
- `animation-direction: reverse` also reverses the curve. The rising box uses `cubic-bezier(.62, 0, .82, .12)` played backwards.
- Wait for `img.decode()` before the next box rises, otherwise it appears in pieces on a slow phone. Load all covers of the stage when the page is ready, not on arrival.
- **In nested CSS `&` cannot stand for a `::before`.** `[dir="rtl"] &` inside `&::before` disappears without a message, in the finished build too: the clock filled from the wrong side in Arabic. Use `var(--way)` instead.
- The clock is a CSS animation on `transform`. `animation-play-state: paused` is the whole pause logic. Do not write a `setInterval`.

**On phones**
- **Bars at the lower edge:** `position: sticky; bottom: 0` as the last child of `main`, not `position: fixed`. After the keyboard closes, Safari on iOS 26 can leave fixed bars in the wrong place ([reports](https://developer.apple.com/forums/thread/800125)). The preview still uses `fixed` at checkout.
- **What stays while a page scrolls covers what gets the focus.** Safari brings a field with a mistake only just into the window: it stood behind the header, and "Save" seemed to do nothing. So the admin on phones and every page with a bar say how much is covered with `scroll-padding` (`globals.css`), and every form leads to what is wrong with `leadTo` (`lib/keyboard.ts`), into the middle of the window, where its name is seen too. The header of the shop is gone while a phone reads on, and the first step back with the keyboard brings it, over what has just got the focus. There the element itself keeps the distance (`scroll-margin-top` on `main :focus-visible`): a padding counts for what stands in the header too, and with the keyboard there the page ran to its beginning. A test that only asks for the focus notices nothing, it has to measure.
- **Safe area:** `viewport-fit=cover`, and `padding-bottom: calc(14px + var(--safe))` on everything that touches the lower edge. Otherwise the iPhone's home line lies on the button. The header adds `--roof` to its height. The side margin `--gut` already contains the side insets; what runs closer to the edge than that (cart, menu, bar) gets the same distance inside.
- **The keyboard** covers about half of the screen. Do not set `interactive-widget`. Whatever must be seen while typing stands beside the field or directly under it, like the small plaque with the name.
- **Safari on iOS 26 ignores `theme-color`** and takes the colour of its own bars from the background of `body` and from fixed elements at the edge ([details](https://benfrain.com/ios26-safari-theme-color-tab-tinting-with-fixed-position-elements/)). Give `html` the `air` colour of the ground on pages with a stage, paper elsewhere, and set `theme-color` for Chrome and older iPhones anyway (`#fffaf3`, dark `#050202`).
- **The dark behind a dialog** is `absolute` and as large as the page on iPhones (`dialog-dim`). Since iOS 26 the page shows behind Safari's bars, and something `fixed` ends above them.
- `justify-content: flex-end` in something that scrolls makes the first entries unreachable on a low screen. Use `margin-top: auto` on the first child.
- **Safari gives a button that is pressed no focus, and draws a frame around whatever a script focuses then.** So nothing is focused by hand after a press, and the phone menu takes the focus itself, not its first button (`initialFocus`). With a frame inside it the header would stay on the page while reading on. For the keyboard nothing changes. Imitated in Edge, an iPhone has to confirm it (P1-13).
- **Something with `aspect-ratio` and `overflow: clip` never becomes higher in Safari**, its content runs over instead. The tiles of the grid are cut with `clip-path: inset(0)`.
- **Safari loads a photo again only when its address changes.** Whoever asks once more empties `srcset` first (`use-turn.ts`).
- **`sticky` at the lower edge of something with padding keeps that padding free below it.** Fields then shine through under the buttons of a dialog. The dialog gives its lower padding to the row of buttons (`dialog-end`).
- Hover rules only inside `@media (hover: hover)`. On a touch screen they stick after a tap.
- **The browser puts back what was chosen** when somebody returns from another address, and React does not know of it: the third photo was marked, the first one stood on the stage. Radio buttons and checkboxes say `autoComplete="off"` (in `option-row`, `choice-cell`, `switch` and `photos`).
- **Swiping:** `touch-action: pan-y pinch-zoom` on the stage (without `pinch-zoom` nobody could enlarge the picture with two fingers), at least 44 px and clearly sideways (1.4 times more than up or down), mirrored in Arabic. Leave the first 24 px at both edges to the browser's own "back" gesture.

## 5. Components

Build on Base UI for behaviour (focus, keyboard, right-to-left) and style with the tokens. Stage parts live in `src/components/stage`, everything else in `src/components/ui`. All of them appear on `/style` in both languages and modes.

### Ground (the moving chocolate)
- One small WebGL shader, no library, about 4 KB. **Port it from the preview unchanged**: `FS`, `Ground`, `GROUNDS`.
- One hidden WebGL canvas draws for all visible places and is copied into each `<canvas>`. Never create a second WebGL context: phones allow only a few. The one exception: after a phone has taken it away, a new one replaces it (see the traps).
- Drawn at 62% of its size, on the fine screens of phones at full size and never under 390 px, always at most 1100 px wide, 30 pictures per second. It pauses when it is not on screen, when the tab is hidden, and when the visitor stops it.
- When light or dark is switched, every ground takes the other set of colours, the other film values and `uRib` (1 in light mode: the ribbon is drawn).
- **Fallback:** the CSS gradient is always underneath. No WebGL, a lost context or a slow device: the gradient stays and everything still works.
- **Slow device guard:** if the first 60 frames take longer than 40 ms each on average, freeze the ground at its current picture.
- It is decoration: `aria-hidden`, no text inside.

### Piece (the still)
- A cut-out photo on the ground: `position: absolute`, square frame, `object-fit: contain`. The server has already brought every cut-out to the same optical size and foot line ([ARCHITECTURE 10](ARCHITECTURE.md#10-photos)). That size is a little smaller than the boxes in the preview, so on a stage the photo is drawn 13% larger, from the line it stands on.
- A photo with its own background fills what the slab leaves free and dissolves behind the glass, so nothing important is covered. It never appears on the landing page.
- It carries the photo's description as `alt`.

### Slab
- A look, not a component: the class `slab` on any element, together with a second one for its place (`slab-side`, `panel`, `shelf`, `cart`).
- Padding 42 px, on phones 22 px and 8 px away from the edges of the screen. One title, one sentence, one main action.
- Slides in with `transform` only.

### Shelf (home)
- A long, low slab at the foot of the hero. Start: one button per box with its thin line. From 1200 px its name stands above the line, below that only the line (the name stays for screen readers). Then the pause button, the price, "See it".
- Phones: the lines and the pause button in the first row, price and "See it" in the second.
- Buttons carry `aria-pressed`. A tap target is at least 44 px high although the line is 1 px, or 3 px while it runs.
- Tapping the box itself opens it. Swiping chooses the next one.

### Bar at the lower edge
- One per page, never two. The main action on the end side, at least 54 px high and as wide as possible. Beside it only what belongs to the decision: the quantity, or the total.
- `solid` on a slab, paper elsewhere, one thin line above it, safe area below it. Never see-through, never floating, no shadow, no icons.
- It is not a navigation. There is no row of icons at the bottom.

### Tile
- 1 : 1.08, on phones 5 : 7.2, higher only where a very long name or very large letters need it: words begin below 84% of the width, where the chocolate and its shadow end. Tile colour, 3 px gaps, running to both edges. Piece in the upper part, name and price at the bottom. No border, no shadow, no box around the text.
- At most one note: at the top start "New", "Most ordered" in ink, or "Only 3 boxes left" in `warn` under the price, or "Sold out" instead of the price.
- The name is a link that covers the whole tile.
- **Live:** the ground fades in, and a veil of `air` behind the words keeps them readable on any fold, at the bottom, and at the top where a note stands. It goes by the width of the tile and is complete before the highest word can begin.
- Sold out: piece at 42% strength, muted words, never live.
- No photo yet: the item's own ground as a still gradient with the words on it, in ink also when it is sold out. Never a grey box with a camera icon.

### List of the Shop page
- One row for each chocolate, like a printed card, never tiles: the name, what is in it and the price stand together, and three rows fit on a phone. Photo 128 px wide at the start, on the ground of its chocolate as a still gradient, 3 px between two photos, one thin line below the words, not below the photo.
- **"Add" is an underlined word, not a button**: six filled buttons below each other would shout. It becomes − 1 +, without a frame. **The plus stands where the word stood**, so a second tap adds a second box. Each sign takes at least 44 × 44 px of the finger.
- The rest of the row is one link. On a wide screen the focus frames the whole row.
- Why nothing more can be added stands below the row's price, so nothing moves under the thumb.

### Buttons
- 54 px high in the shop, 44 px in the admin, square corners, weight 500.
- **Primary:** filled. One per screen area. **Quiet:** transparent with a 1 px border. **Link:** weight 500, underlined, touch area enlarged to 44 px with an invisible `::after`.
- **Working:** the label stays, a thin line runs along the bottom, it cannot be pressed twice, the width never changes.
- **Disabled:** avoid it. Keep the button active and explain what is missing after pressing.

### Price
- The dirham symbol, a small space, the number. **The symbol is always left of the number, also in Arabic**, with the same height, never together with "AED". Screen readers hear the word in the order of the language: "AED 95", "95 درهم".
- Whole amounts without decimals (`165`), others with two (`212.75`), thousands with a comma.
- On offer: the new price first, then the old one struck through, with a hidden "was".
- The component is always left-to-right. To push it to the end of a row, let the label next to it grow (`flex: 1`). A logical margin on the price itself goes the wrong way in Arabic.
- The official shape is `<symbol id="dh">` in the preview. No font contains it, so `components/ui/drawings.tsx` draws it once per page and `Icon` points at it.

### Option rows (delivery or pickup, extras, payment)
- Full-width rows of 54 px, separated by thin lines. Control, label, price at the end. The whole row can be pressed.
- **Delivery or pickup on phones** stands side by side instead: name above price, at least 78 px wide and 66 px high. One below the other when the text is too large for that. Selected: a 2 px border and a slightly lighter pane (`lift`). This is the look the approved preview gave to sizes.
- **A row without a control** is a line that only says something: "A box of 15 pieces" and its price.
- An extra that needs a text opens its field directly under the row. Nothing paid is ever preselected.

### Folded parts
- "Make it a gift", "I have a discount code", "Add a note for the driver": closed until asked for, a real `<details>`. The label says what is inside. Opened by itself only when something in it is already filled in.
- The words in chocolate appear on a small plaque beside the field while typing, on narrow phones directly under it, in the display font. Before typing, an example shows at half strength.

### Fields
- Label above, always visible. "(optional)" as a word, no stars. Hint below.
- Error: danger-coloured text with an icon under the field, danger border, focus moves there. Say what to do: "Enter a UAE mobile, for example 050 123 4567."
- A field for the other language carries its own `dir` and `lang`. Email, phone and card number are always left-to-right, but start on the side where the page starts.
- **On phones** every field has a row of its own.
- **"Next" on the keyboard goes to the next field and never sends a long form** (`goOn` in `lib/keyboard.ts`): checkout, one chocolate, stock, codes, settings. Forms of one or two fields are sent with it: a code, "Find my order", signing in.

| Field | `inputmode` / `type` | `autocomplete` | `enterkeyhint` |
|---|---|---|---|
| Name | text | `name` | `next` |
| Mobile | `type="tel"` | `tel` | `next` |
| Email | `type="email"` | `email` | `next` |
| Area | text | `address-level2` | `next` |
| Street, building and flat | text | `address-line1` | `next` |
| Code | text, `autocapitalize="characters"` | `off` | `go` |
| Numbers in the admin | `inputmode="numeric"`, prices `decimal` | `off` | `next` |

### Choice cells
Days, times, emirates.
- Days in 6 columns, on phones 3. Times in 4, on phones 2. Emirates in 3 or 4, on phones 2 or 3, whatever leaves no hole. Selected: filled with the button colour. Not available: tile colour, no border, one word under it: Full, Closed, Too soon.
- "Another date" opens a calendar of one month in a dialog, on phones from the lower edge: 7 columns with cells of at least 44 px, the week starts on Monday, days that cannot be chosen are muted. Built from our own cells, no date picker package.

### Quantity
- Minus, number, plus. 44 px targets, no box. As soon as the limit is reached the plus turns pale like the minus at 1, and the reason stands above the bar: "Only 2 boxes left". The bar grows upwards, so nothing moves under the thumb, and the slab has room below its last line, so the reason covers nothing when one has scrolled to the end (only text at 200% can need two lines for it, and then the line above is hidden until one takes one less). What the page says already is not told twice, only screen readers hear it.

### Header
- Start: Shop, My orders, About us, and in the margin before them, on every page but the first, an arrow back: the menu keeps its place. Middle: wordmark. End: language, sign in (or the first name), "Cart" with the bag. At least 16 px between the three: a long name goes over two lines before it touches its neighbours.
- On a stage it is transparent, with a soft veil of `air` behind it. Once scrolled it becomes glass, and paper glass after the stage has gone.
- **The bag** is drawn: a box of 22 × 18 px with a line of 1.5 px and a round handle, and the number of items stands in it. Empty: nothing. Three digits make it wider, never the number smaller. "Cart 2" had read like a second cart.
- Phone: arrow back, menu, wordmark, bag. The first page has no arrow and has room for the other language and "Sign in" instead. What is drawn (arrow, menu, bag) can be pressed on 44 × 44 px. It leaves while reading on and returns with the first move upwards. It never leaves while something in it has the focus.
- Checkout and card: only the way back and the wordmark.
- **Phone menu:** a list that hangs from the header, on paper, never glass, because a page lies behind it. Rows of 48 px with a thin line between them, in the ordinary font, pages a little stronger than the rest. The two switches are square like everything else. It comes out from under the header in 0.25 s and ends where its rows end, so the page stays visible below. "Close" stands where the button was that opened it. Focus moves in, stays in, and comes back.
- **Large letters:** the header stays one line, so its letters and drawings grow only as far as the window is wide (`--rem` in `header.css`).

### Cart
- **Takes the place of the slab. It never lies on top of it.**
- Head: the title, under it the free-delivery sentence whose underline fills up. Together at most 92 px. The way out is the arrow in the header.
- **One row per item, 56 to 60 px high:** picture 56 px without a box; name and price on the first line, details and quantity on the second. Thin line between rows. Details may wrap once.
- Foot: the total with its small explanation, "Checkout" beside it. **No subtotal, no delivery row, no VAT line.** They stand at checkout.
- Longer than the space: the list scrolls inside, head and foot stay. `overscroll-behavior: contain`.
- Focus goes to its heading. Escape and the arrow bring back what was there. A removed line keeps its height as "The Evening Box removed. Undo" until the cart is closed.
- Measured in the preview: 4 rows at 390 × 664 without scrolling, 6 at 1440 × 900.

### Last look (checkout on phones)
- One row under the title: small photos of the lines, "2 boxes", "Show". It opens all lines in place.

### Order steps
- Four thin lines side by side with a word under each. Done: full strength. Current: full strength and weight 500. Coming: 24%. No circles, no ticks.

### Messages
- **Short message:** ink background, at the lower end, 6 seconds, announced to screen readers. It never covers a bar, a field or the buttons of a dialog.
- **Dialog:** only before something that cannot be undone. Solid paper, title as a question, two buttons with verbs ("Cancel order", "Keep it"). On phones from the lower edge.
- **Empty state:** tile-coloured area, one display line, one sentence, one action.

### Admin
- **The frame belongs to the shop, the page is plain paper.** Titles in the display font, everything that is read or typed in the body font. No glass above a table, no moving ground: somebody looks at it for eight hours. The one exception shows the grounds themselves, where the owner picks one.
- **The chocolate stands still there:** a photograph of our own ground, one for each mode, 30 and 17 KB. With less quality more of its soft shades fall into steps. `scripts/ground.mjs` takes them again when a ground has changed. A veil of `air` keeps the words readable (`--veil` in `admin.css`), and it grows with the letters, not with the window: on a low screen the whole sidebar stays light. In high contrast mode there is no picture.
- Sidebar 232 px: the name of the shop and the pages of the admin, 46 px each, the current one underlined like a link. Cream above, where they stand, caramel below. Phone: the header of the shop with the same picture, and its menu, which is one part for both (`ui/menu.tsx`).
- Tables with thin lines, whole row clickable. Details open beside the list from 1280 px, with a cross that takes them away, and replace it below. What counts for a list is its own width, not the window: too narrow for a table, its rows are blocks.
- **The numbers of the dashboard stand on cream cards** (`tile` on paper), the wish of the client. What keeps them from looking like everybody's dashboard: different sizes, square corners, no frame, no shadow, no icon, no arrow in a circle, one short sentence below a number, and the titles in the letters of the shop. Everywhere else numbers are plain text, and a card never stands in a card.
- On phones a table row becomes a block: what it is on top, numbers below, the action at the end side. A small table of short words and numbers stays a table (`isSmall`), so that numbers can be compared downwards.
- **A heading that sorts** has a thin line below it. The one that counts now is ink and has a small arrow. No coloured column, no pair of triangles beside every word.
- **Tabs** may be wider than a phone. The chosen one always stands in sight, also after a reload or by a link.
- **Search and filters** stand in one row above the tabs, each with its name. On a phone the search stays, and "Sort and filter" opens the others right below itself, each with its name beside the field: two fields in one line would cut off what was chosen.
- **One Save per page.** A bar at the lower edge shows "2 unsaved changes", Discard and Save, only when something has changed. Before that nothing is seen of it and it covers nothing, only its room stays at the end of the page. It comes and goes when no finger has touched the page for half a second: over a "+" that was just pressed, "Save" would get the second tap. Something new has "Save" from the beginning, which leads to what is missing. "Saved" and "Changes discarded. Undo" stand in its place and cover nothing.

### Charts
- Load the `dataviz` skill first. One series in `chart`, bars up to 24 px with square tops, like a piece of chocolate, less on narrow ones, thin grid, value label only on the highest bar, and a "Show as table" switch. Time runs from the start side in both languages.
- **No library:** the bars are plain boxes in the page, each as high as its part of the chart (`components/admin/dashboard/chart.tsx`, `chart.css`). They come with the page and need no script. New ones grow in half a second (`@starting-style`), numbers fade in within a quarter. While they are on their way the cards step back to 40 %, found by `:has()` on the line in the pressed link. A quick answer is there before one sees it. After that nothing moves, and with reduced motion they are simply there. Even then each change lasts one frame, with the old value in it: so the number above the highest bar and the box with a number have a `key` each.
- **The orders are one bar of chocolate, broken into pieces** with 2 px between them. The browns mean something: `step-1` (new) to `step-4` (delivered), the further the darker, in dark mode the lighter. A cancelled one is an empty piece with a line. `step-1` has little contrast, so each piece has its name and its number in words below the bar. New browns are checked with the validator of the skill (`--ordinal`) on `tile`, not on paper, and `colours.test.ts` notices one that is lost on the card or looks like its neighbour.
- The value of one bar stands above its bar for whoever points at it with a mouse, goes along the chart with a finger (up and down still moves the page) or uses the arrow keys. It never reaches beyond the ends of the chart.
- Below the bars at most seven are named, the months of the first year all twelve, on a phone and with very large letters three or four, always the last one ("Today", "Now"). After a year only the years stand there. A week shows every day from 390 px on, because Arabic names touch each other on smaller phones.

### Emails
- One narrow white column: wordmark, one sentence, the order, one button. System fonts. "AED" instead of the symbol. Colours: ink `#24130c`, muted `#6b564a`, line `#eadfd4`, tile `#faf5ee`, button `#35190f`.

### Wordmark and icons
- Placeholder: "LAYL" and "ليل" (night) in the display font, letter spacing .3em in Latin only. No symbol. Everything about the brand sits in one component, one settings row and one icon (`app/icon.svg`).
- **Icons are the drawings of the preview** (its `<symbol>`s), all in `components/ui/drawings.tsx`, shown by `Icon`. Strokes of 1.5 to 2 px, only where a word would be too long. Arrows are mirrored in Arabic. If one is missing, draw it in the same way, no icon package.

### Photo guide for the owner

The look stands or falls with the photos. This list goes to the photographer.

1. One box or one chocolate per photo, nothing else in it. An open box shows **all its 15 pieces**: people count.
2. Camera about 30 degrees above the table, straight in front, the same for all photos.
3. Soft light from above and slightly left, no hard flash.
4. Delivered as PNG or WebP with a **transparent background**, soft shadow kept if possible, at least 2000 px wide.
5. A second photo may show the chocolate cut open. It sells better than any text.
6. Photos with a background (hands, table, packaging) are welcome as additional photos, never as the first one.

## 6. Do's and Don'ts

### Do:
- **Do** start every page on a phone, at 390 × 664, and hold it in one hand.
- **Do** ask of every element: would anyone miss it? If not, remove it.
- **Do** keep the chocolate still while it stands, and let only the ground move.
- **Do** show one main action per screen.
- **Do** write like a person: short, warm, exact.
- **Do** design the Arabic page as Arabic, not as a mirrored English page. Read it aloud.
- **Do** keep every target at 44 px or more, in both directions, and give focus a visible 2 px ring. A short word such as «عربي» is narrower: the look `wide-touch` enlarges what can be pressed, not what is seen.
- **Do** use the same word for the same thing everywhere ([words](PAGES.md#words-we-use)).
- **Do** test text against the worst moment of the movement, in both modes.

### Don't:
- **Don't** put pills, bubbles or circles around numbers. A count is plain text, "5 new", and in the header it stands in the drawn bag. The client named this one explicitly.
- **Don't** add sections, bands, recommendations or badges to the home page. It was "too crowded" once.
- **Don't** let anything change by itself, except the boxes on the home page: no other sliders, no rotating banners, no counters running up.
- **Don't** copy Cartier: no red and gold, no panthers, no borrowed photos, texts or page layouts. We took one idea, not their brand.
- **Don't** use gold in the interface. Gold belongs on the chocolate.
- **Don't** put a stage behind a form, a list or a table.
- **Don't** make the liquid splash, drip over the page edge or react wildly to the pointer. It is slow and heavy.
- **Don't** use gradient text, neon glows, coloured stripes on boxes, small capital labels above headings, or numbered sections "01, 02, 03".
- **Don't** put cards inside cards, or boxes around things that space already separates.
- **Don't** use a flat cream or beige page. Paper is white. Cream exists only as white chocolate that flows, on a stage, under a chocolate in the grid, and under the numbers of the dashboard.
- **Don't** add a row of icons at the bottom of the phone, a round floating button or a chat bubble.
- **Don't** hide something behind hovering. Phones cannot hover.
- **Don't** open popups on arrival, for the newsletter, for notifications or for anything else.
- **Don't** add glass to something because it looks empty. Empty is the point.
- **Don't** use emoji as icons, or sentences such as "Indulge in a world of flavour".
