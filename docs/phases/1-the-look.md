# Phase 1: The look

**Goal:** the approved preview becomes a real app. Everything after this phase is built from these parts.
**Afterwards one can see:** the home stage with the four boxes taking turns, one chocolate with its price, the frames of shop and admin. In both languages, light and dark, on a real phone.
**Read first:** [DESIGN](../DESIGN.md) completely, [PAGES 1 and 2](../PAGES.md#1-rules-for-every-page), [ARCHITECTURE 9](../ARCHITECTURE.md#9-languages-numbers-dates), [10.3](../ARCHITECTURE.md#103-the-moving-ground), [13](../ARCHITECTURE.md#13-freshness). Then open [preview.html](../design/preview.html) **in a window of 390 × 664**, light and dark, English and Arabic, and tap through every page.
**Skills:** `impeccable` when judging screens. `senior-frontend` as a checklist. Ours wins.

> **The look is approved. Port it, do not redesign it.** Measures, colours, curves and times are in the preview's `<style>` and script. Copy values, not markup. Commands to find each part: [DESIGN, table at the top](../DESIGN.md#design-system-layl-placeholder-name).

**Contents:** [Tasks](#tasks) · [Edge cases](#edge-cases) · [Security](#security) · [Ready for many](#ready-for-many) · [Gate 1](#gate-1) · [Traps](#traps)

---

## Rules for all parts of this phase

- **Folders:** `components/stage` (Ground, Stage, Piece, Boxes) · `components/ui` (everything else without business rules) · `components/shop`, `components/admin` (frames). File names in small letters with dashes, one component per file, a named export.
- **Styling:** Tailwind classes with our tokens. All tokens are in `src/app/globals.css`. Something that needs more than about ten classes and appears often becomes an `@utility` in the file of its kind beside it: `parts.css`, `forms.css` (P1-02), `stage.css` (P1-04), `frame.css` (P1-06, the header in `header.css` since P5C-02), `boxes.css` (P1-08). One file for everything would be too long.
- **Server first:** `'use client'` only where the browser has to react: state, focus, observers, storage. For example fields with state, dialog, toast, phone menu, header, ground, boxes, theme and movement, `error.tsx`, the offline line, choosing a quantity, `Refresh`, `SaveBar`. As small as possible: the page around them stays a server component.
- **Texts** come from `messages`. Client components get theirs through `clientTexts('common', 'errors', …)` in the layout. "Missing message" usually means an area is not named there.
- **Props are few.** A part takes what its uses need today. No `variant` with six values, no `className` passed through "in case".

---

## Tasks

### P1-01 · First parts and the page `/style`

**Files:** `components/ui/{button,link-button,price,photo,icon,drawings,note,skeleton,empty}.tsx`, `app/[locale]/style/page.tsx`

| Part | Props | Must do |
|---|---|---|
| `Button` | `kind: 'main' \| 'quiet'`, `busy?`, the usual button attributes | 54 px, in the admin 44 px (a CSS variable `--btn-h` set by the admin layout). `busy`: the label stays, a thin line runs along the bottom, `aria-busy`, presses are ignored. The width never changes. Line of light on hover only inside `@media (hover: hover)`. In the preview: `.btn` |
| `LinkButton` | `href`, `kind` | The same look on our `Link` |
| `TextLink` (same file) | `href` or `onClick` | Weight 500, underlined, 44 px touch area by `::after` |
| `Price` | `fils`, `was?` | See [DESIGN, Price](../DESIGN.md#price). Dirham symbol by `Icon`: `drawings.tsx` puts every small drawing on the page once, `Icon` points at it. Always `dir="ltr"`. Screen readers hear `common.price.aed` and `common.price.was` instead of the drawing: "AED 165, was AED 170" |
| `Photo` | `photo: { key, width, height, blurDataUrl, isCutout }`, `alt`, `sizes`, `first?` | `<img>` with `srcset` of the existing widths (`photoWidths` in `lib/photo.ts`), width and height. Give `sizes` so that a phone takes the file of 960 px (`NFR-PRF-04`): more than two pixels for each point are sharp enough, with less than half the data of 1600 px (samples: at most 40 instead of 101 KB) and a third of the memory. `first`: `fetchpriority="high"`, not lazy. A photo that fails to load is hidden, its ground stays |
| `Note` | `note` | One of the four notes of `BR-19` as plain text |
| `Skeleton` | `className` for the size | Tile colour, one line of light. Hidden from screen readers, the area around it says `common.loading` once |
| `Empty` | `title`, `text?`, `children` | Tile colour, display line, sentence, one action |

`/style` shows every part in every state and grows with each task. `notFound()` when `APP_ENV` is `production`. It is a working tool: no texts from `messages` needed, put `// rule-ok:` or a Biome suppression with the reason "style page" at the top.

**Edge cases:** price 0 (`common.price.free`), 1,234.50, very long button text in Arabic (wraps to two lines, the button grows), photo without `srcset` widths above 960.
**Done when:** `/en/style` and `/ar/style` look like the preview in both modes at 390 px and 1440 px.
**Commit:** `P1-01 button, price, photo and the style page (NFR-LEG-01)`

### P1-02 · Parts for choosing and typing

**Files:** `components/ui/{field,option-row,choice-cell,quantity,fold,switch}.tsx`, `app/forms.css`

| Part | Must do |
|---|---|
| `Field` | Label above, always visible; "(optional)" as a word; hint; error with icon below, `aria-describedby`, `aria-invalid`. `<input>` or `<textarea>` by prop `lines`. 52 px, 16 px text. Passes `inputMode`, `autoComplete`, `enterKeyHint`, `dir`, `lang`, `maxLength`. Table of all fields: [DESIGN, Fields](../DESIGN.md#fields) |
| `OptionRow` | Radio or checkbox as a row of 54 px: control, label, price at the end. Radios are round (the one `rule-ok` for `border-radius`), checkboxes square. The whole row can be pressed. Without `type` it is only a line, for "A box of 15 pieces" and its price. Real `<input>` elements, drawn by us, focus ring on the row |
| `Options` (same file) | The question and its rows, in a `<fieldset>`. With `cells` the rows stand side by side on phones, for delivery or pickup: at least 78 × 66 px, 2 px border when selected |
| `ChoiceCell` | Day (72 px high, `above` says "Today"), time, emirate (60 px). Selected: filled. Not available: tile colour and one word, `aria-disabled`, still reachable so that the reason is read out |
| `Quantity` | Minus, number, plus, each 44 px. `role="group"` with `common.step.quantity`. At the limit the plus is pale and does nothing, whoever uses it says why. The number is announced politely |
| `Fold` | `<details>` with title, small line and a plus that turns into a minus |
| `Switch` | A checkbox that looks like a switch, square corners |

- All of them work without JavaScript inside a `<form>` wherever the browser can.
- **Never** a red star, never a placeholder instead of a label.
- Arrow keys inside radio groups follow the reading direction. Real radios do it by themselves.

**Edge cases:** error text of two lines · label of 60 characters · two choices side by side on a phone · a row with nothing to choose (no radio, just the line) · number 50 in the quantity.
**Commit:** `P1-02 fields, choices and quantity (NFR-A11-03)`

### P1-03 · Dialog, short message, bar

**Files:** `components/ui/{dialog,toast,bar}.tsx`

- **`Dialog`** on Base UI `Dialog`. The shop loads it when it is needed, because every kilobyte counts there, and catches a file that does not arrive (see `menu-button.tsx`). The admin imports it directly: a dialog must also open without a connection, otherwise the page breaks and takes with it what was typed. It is open as long as it is rendered, so it needs no `open`. Title as a question, one sentence, two buttons with verbs. The harmless one comes first and has the first focus. Wide screens: in the middle, 460 px. Phones: from the lower edge, full width, safe area below. Solid paper, no glass. Background `rgb(0 0 0 / .5)` as a token.
- **`toast(text, undo?)`** on Base UI `Toast`: ink background, 6 seconds, stays while the pointer or focus is on it. Phones: above the bar and above the keyboard, never on it. **Below a dialog**, there it would lie on the harmless button. At most one at a time. **"Undo" closes the message first**, so it can only be pressed once and the focus returns to where it was. `<Toasts />` stands once in the layout that needs it. It adds 17 KB on arrival, with `next/dynamic` too, because it is rendered at once. So only where messages are shown: so far that is the admin, the "Undo" of the cart stands in the row itself.
- **`Bar`**: `position: sticky; bottom: 0`, last child of `main`. **`main` has no padding at the sides**, a `div` inside it has, so the bar runs from edge to edge. Its colour is the token `--sheet`: paper, `solid` on a slab. One thin line above, `padding-bottom: calc(14px + var(--safe))`. Below 300 px of window height it stops sticking.

**Edge cases:** dialog open and Back pressed: the browser leaves the page and the dialog goes with it, nothing to build · phone lying on its side: the dialog scrolls inside · toast while the keyboard is open.
**Commit:** `P1-03 dialog, short message, bar`

### P1-04 · The moving ground

**Read:** [ARCHITECTURE 10.3](../ARCHITECTURE.md#103-the-moving-ground), [DESIGN, Ground](../DESIGN.md#ground-the-moving-chocolate). **Files:** `lib/ground/{shader,colours,gpu,engine,load}.ts`, `lib/movement.ts`, `components/stage/ground.tsx`, `components/ui/movement.tsx`, `app/stage.css`

1. **`shader.ts`**: `FS` from the preview, character by character. Do not "improve" it. The vertex shader is one line beside it.
2. **`colours.ts`**: `GROUNDS` for light (6 colours, film `[.06, 0]`, ribbon 1) and dark (4 colours, film `[1.05, .22]`, ribbon 0), keyed by the enum `PLAIN`, `RASPBERRY`, `PISTACHIO`, `SAFFRON`. Table in [DESIGN 2](../DESIGN.md#the-grounds). The CSS fallback gradients `[data-g]` go into `stage.css`.
3. **`gpu.ts` and `engine.ts`**: port the object `Ground` of the preview, with readable names, as modules with functions (signature in ARCHITECTURE 10.3). `gpu.ts` draws one picture, `engine.ts` decides which, when and with what. The shader is translated in the background, never wait for it. Keep these values: width × 0.62, at most 1100 px, on fine screens the full width, never under 390 px · a frame at most every 32 ms · colours melt by 0.045 per frame · light follows by 0.06 · ring 2600 ms · calm 0.58 · zoom 3.1 × stage height ÷ piece height · shift from the piece's centre at 60% of its height · start time 18 s, tiles offset by 7.3 s each.
4. **`ground.tsx`** (client): a `<canvas aria-hidden>` that registers itself on mount and leaves on unmount. Props `ground`, `pitch`, `always` (meaning and values in ARCHITECTURE 10.3; `pitch` follows from `hasPlaque`, so it needs no field). On a stage it passes the pointer on with `light`, only with `@media (hover: hover)`. The engine is loaded with `import()` after the page is interactive (`requestIdleCallback`, otherwise a timeout of 200 ms).
5. **Everything stops** when nothing is in view, when the tab is hidden, on `webglcontextlost` (the gradient stays, on `webglcontextrestored` it starts again) and when the first 60 frames need more than 40 ms on average (it freezes the current picture). What stands still is painted once more after a change of size, of the mode or of `?at=`.
6. **Movement switch:** `movement` in `localStorage`, a class `still` on `<html>`, set before the first paint by **our own** small script in `[locale]/layout.tsx`: `<script nonce={nonce}>` with one string as its child, that reads `movement` in `try` and adds the class. The script of next-themes has no room for it. Words `common.prefs.stop` and `common.prefs.start`.
7. **`?at=20`** freezes time outside production, for screenshots and measurements.

**Edge cases:** no WebGL · context lost · reduced motion (one still picture) · window resized · 320 px · light to dark while it moves · seven grounds on one page and only one WebGL context · Back button: the canvas is there again and paints.
**Done when:** side by side with the preview nobody can tell the difference. In Chrome's performance panel no task above 50 ms on a processor slowed down 4 times.
**Commit:** `P1-04 the moving ground (FR-LNG-06, NFR-PRF-05)`

### P1-05 · Stage, piece and slab

**Files:** `components/stage/{stage,piece}.tsx`, the looks `stage`, `piece`, `piece-fill`, `slab` and `slab-side` in `stage.css`, the page `/style/stage`

- **`Stage`** (server): `section` with `data-g`, gradient, `Ground`, children. As high as the window (`svh`), at least 430 px on a phone lying on its side, and higher when very large text needs it. Named grid areas on phones: header, words, piece, slab. Swiping comes with the boxes (P1-08).
- **`Piece`** (server): `Photo` in a square, `object-fit: contain`, on a stage 13% larger than its frame, because the server frames every cut-out a little smaller than the boxes of the preview. Not a cut-out: the photo fills what the slab leaves free, `object-fit: cover`, and dissolves behind the glass.
- **The slab** is a class, not a component: the glass of [DESIGN 4](../DESIGN.md#4-elevation) with `::before` and `::after` on any element. Blur by the variable `--blur`: 7 px, phones 26 px, cart and menu 30 px.
- Fallbacks: no `backdrop-filter`, `prefers-reduced-transparency`, `forced-colors` → `solid` with a normal border.

**Done when:** a screenshot of the slab over all four grounds in both modes equals the preview. Move the slab with `transform` once and make sure the glass stays glass.
**Commit:** `P1-05 stage, piece and glass slab (NFR-UX-02)`

### P1-06 · Frame of the shop

**Read:** [PAGES 1](../PAGES.md#1-rules-for-every-page), [DESIGN, Header](../DESIGN.md#header). **Files:** `app/[locale]/(shop)/layout.tsx`, `components/shop/{header,header-frame,menu-button,phone-menu,footer,whatsapp,wordmark}.tsx`, `components/ui/{theme-switch,language-link}.tsx`, `server/queries/settings.ts`, `app/frame.css`

1. `getSettings()` reads the one row, wrapped in React `cache()` so that one page asks once.
2. **Wordmark** is the only place that shows the name. It comes from the settings.
3. **Header, three forms:** *full* (Chocolates → `/#all`, About us · wordmark · language, Sign in, Cart), *back* (checkout), *change* (card page). A prop, no reading of the address. On a stage transparent with a veil of `air`; after 24 px of scrolling glass, `solid` for whoever asks for less transparency. A link to the address that is already there (`/#all` for the second time) has to scroll too. Phones: it leaves when scrolling down more than 8 px, returns with the first move up, never leaves while the focus is inside or the menu is open. Use one scroll listener, `passive`, and a class. No state per pixel.
4. **The number of items in the cart** comes with P3B-01, where the cart exists, since [P5C-02](5c-first-feedback.md#p5c-02--header-arrow-bag-sign-in) in a drawn bag.
5. **Language:** a plain `<a hreflang>` to the same address in the other language, with the query string ([ARCHITECTURE 9](../ARCHITECTURE.md#9-languages-numbers-dates)).
6. **Theme:** next-themes. The switch runs inside `document.startViewTransition` when it exists and motion is allowed. Update `<meta name="theme-color">` (`#fffaf3`, `#050202`) and the grounds at the same time.
7. **Phone menu:** a Base UI dialog, loaded on demand, in the place of the slab until [P5C-03](5c-first-feedback.md#p5c-03--the-menu-the-words-somebody-to-call), since then a list that hangs from the header. Order and position from PAGES. Escape, "Close" and the Back button of Android (`CloseWatcher`, other browsers do not offer that) bring back what was there, the menu itself takes the focus and gives it back to the menu button. A phone that is turned and becomes wider than 900 px closes it.
8. **Footer** from PAGES. **Links to pages that do not exist yet are left out in header, phone menu and footer.** The task that builds the page adds them in all three: P2B-04 (About us, legal pages), P3B-01 (Cart), P3B-06 (Find my order), P4A-03 (Sign in). They are already written behind `all &&`, the task takes that away. The complete frame can be seen on `/style/stage`.
9. **Skip link** `common.nav.skip`, first focusable element.
10. **`viewport-fit=cover`** in the root layout (`export const viewport`). Without it `--safe`, `--roof` and `--side` stay 0 on every iPhone, and the page ends beside the camera instead of running under it.

**Edge cases:** no WhatsApp number (the link disappears) · a shop name of 30 characters at 320 px · the language is switched on `/shop/x?line=…` · theme "follow the device" and the device changes while the page is open · 200% zoom.
**Done when:** the complete header, menu and footer on `/style` equal the scenes `home&nav=1` and `about&nav=1`, in both languages.
**Commit:** `P1-06 header, phone menu and footer (FR-LNG-02 to 07)`

### P1-07 · Page changes, focus, not found, error, offline

**Files:** `components/ui/{focus-on-change,offline,crash}.tsx`, `components/stage/travels.tsx`, `app/[locale]/{not-found,error}.tsx`, the same two in `(shop)` (with header and footer), `app/global-error.tsx`, `i18n/{navigation,progress}.tsx`

1. After a page change inside the shop the focus goes to the `h1` (`tabIndex={-1}`, no ring). Not on the first load, not with the Back button. A link within the page (`/#all`) gives it to its goal and scrolls there, also when the address already is the same. The Back button then returns to where one was.
2. **The piece travels:** React `ViewTransition` with the same name on the piece of the tile and of the stage (`piece-<slug>`). Only one element with that name may be visible. 0.8 s, curve from DESIGN. The slab must not fade, see [DESIGN, traps](../DESIGN.md#technical-traps).
3. **Not found** and **error** as in [PAGES 3.12](../PAGES.md#312-not-found-and-errors). The error page shows `common.crash.reference` with the `digest`, nothing else. `global-error` has no providers: two languages side by side, plain HTML.
4. **Offline:** one line at the top, `common.offline`, on `offline` and `online`.
5. **No `loading.tsx` in the shop** ([ARCHITECTURE 13](../ARCHITECTURE.md#13-freshness), "From page to page"). The old page stays, and `Progress` in the pressed link shows that something happens, after 0.2 s. It stands in our `Link`, once for all of them. The phone menu stays open that long.
6. **Titles:** a page gives only its own name, the layout of the shop adds the name of the shop.

**Edge cases:** error inside the layout · 404 for `/en/xyz`, for `/xyz` (redirects to `/en/xyz` first) and for a photo · connection lost and back within a second (no flicker: show after 1 s).
**Commit:** `P1-07 page changes, not found, error, offline (NFR-UX-07)`

### P1-08 · Home stage: four boxes that take turns

**Read:** [DESIGN, The turn of the boxes](../DESIGN.md#the-turn-of-the-boxes), [PAGES 3.1](../PAGES.md#31-home--), `BR-17`. In the preview: `hero`, `turns`, `swap`, `turn`, `run`. **Files:** `components/stage/{boxes.tsx,use-turn.ts,stage.tsx}` (`Stage` now runs in the browser too, because it listens for swipes), `app/{boxes,turn}.css`, `lib/{session,idle}.ts`, `server/queries/shop.ts` (`getShop`), `server/rules/shop.ts` (`pickBoxes`, `oldPriceOf`), `app/[locale]/(shop)/page.tsx`

1. **`getShop()`** replaces `listItems()` of P0-10, move it and its test along. It reads all visible items with their photos in one query, wrapped in `cache()`. The boxes are picked by the rules of [ARCHITECTURE 7.7, point 1](../ARCHITECTURE.md#77-what-stands-where-on-the-home-page). The selection is a pure function `pickBoxes(items)` in `server/rules/shop.ts` with tests: four, three, one, none with a place, all sold out, one sold out, a cover with background.
2. **The server** renders everything: `h1.sr` with the brand and `home.metaTitle`; all names (`h2`) and sentences in **one** grid cell, only the first visible; the first box; the shelf. Without JavaScript the first box, its price and "See it" work, and the lines are links to the items.
3. **`Boxes`** (client) holds which box is current and which is still seen while they change (`useTurn`), and a flag in a ref, "a turn is running". Nothing else about the turns.
   - The clock is the CSS animation `fill` on the current line, 4 s since [P5C-01](5c-first-feedback.md#p5c-01--light-first-four-seconds-a-clearer-line), without an end. `onAnimationIteration` → the next box whose photo is there. **No `setInterval`, no `setTimeout` as a clock.**
   - `data-waits` on the stage pauses it: set by `IntersectionObserver` (threshold .35) and `visibilitychange`. **A hidden tab is not drawn, so a style that is set there does nothing until one comes back:** `getAnimations()` applies it at once. Mouse on the shelf, focus in the shelf, finger on the box, the open menu and a page that is on its way pause by CSS alone (`:hover`, `:has(:focus-visible)`, `:active`, `:has(.menu, .progress)`).
   - `turnTo(box)`: a turn that is running takes the last choice. Sequence and times exactly as in the table in DESIGN. Preload all covers after the page is interactive, `await img.decode()` before the next box rises.
   - With `still` or reduced motion: exchange the picture at once.
4. **Shelf:** buttons with `aria-pressed`, text = name of the box, hidden visually below 1200 px. `role="group"` with `home.turns.label`. Pause button `home.turns.stop` / `start` with the icons `pause` and `play`, remembered as `turns` in `sessionStorage`. Price and "See it" follow the current box.
5. **Screen readers:** automatic turns are not announced. A turn by hand is (`aria-live` only for that moment).
6. **Swipe** on the stage as in DESIGN, mirrored in Arabic. A short tap on the box opens the item.
7. `@property --sink`, `--water`, the keyframes `sink` and the classes for leaving and coming go into `turn.css`, because the photos of an item change the same way. Words and shelf are in `boxes.css`.
8. **Below the stage** stands a plain list with names and prices, only until P2B-02 builds the grid.

**Edge cases**

| Situation | Expected |
|---|---|
| One box | Stands still, no lines, no pause button |
| Two taps within a second | The last one counts ([DESIGN](../DESIGN.md#the-turn-of-the-boxes)) |
| Back from the page of a chocolate | The box from which one left stands there |
| The next photo is slow or fails | The clock passes that box over until its next turn. Is no other photo there, the old box stays, and the next full line looks again. By hand: the box comes, after 4 s also without its photo. A photo that failed is asked for again each time |
| "See it" pressed, then another link before the page was there | The boxes go on |
| Two fingers on the stage | They zoom, nothing turns |
| "See it" opened in a new tab | The boxes here go on |
| The tab was hidden for an hour | It goes on from where it was, no run of catch-up turns |
| Leaving the page in the middle of a turn | No error, no state set after unmount |
| Language or theme changed during a turn | The turn ends in the new colours |
| Names of different length, one with two lines | Nothing below moves |
| Arabic | Lines fill from right to left, swiping is mirrored |

**Test** (`tests/e2e/{boxes,boxes-clock}.test.ts`): turns by itself after 4 s · tapping line 3 shows box 3 · pause stops it · with `prefers-reduced-motion` nothing turns in 8 s · price and link belong to the visible box.
**Commit:** `P1-08 four boxes take turns on the home stage (FR-HOM-02, 03, BR-17)`

### P1-09 · One chocolate: stage, photos, price

**Read:** [PAGES 3.3](../PAGES.md#33-one-chocolate--shopslug). In the preview: `item`, `shots`, `mini`, `opt`. **Files:** `app/[locale]/(shop)/shop/[slug]/page.tsx` (no `loading.tsx`, see P1-07), `components/shop/item/{photos,choose}.tsx`, `app/item.css`, `getItem(slug)` in `queries/shop.ts`, `isRare` in `rules/shop.ts`

1. Phone: the piece fills what is left above the slab (`--h`, `--free` in the preview). **Name, sentence, price, the 24 hours and the bar are visible at 360 × 600 before scrolling.** Wide: slab at the end side.
2. **Photos:** small pictures only with more than one photo. Tap, swipe, arrow keys. The change uses the same sinking and rising, without a change of colour. A photo with its own background fills what the slab leaves free.
3. **The price:** one row, `item.box` with `PIECES_PER_BOX` and at the end the price, on offer with the old one (`BR-22, 30`). There is nothing to choose, so it is no radio group. "Only 2 boxes left" at or below the warning level, "Sold out" instead of the price. The preview still shows sizes there: take its slab and its rows, not the choice.
4. **The 24 hours** (`BR-11`): directly below, `common.when.ahead` with `deliveryHoursAhead` of the settings. The earliest time follows in P2B-03.
5. **Bar:** quantity and "Add to cart" with the exact price. The button does nothing until Phase 3: it shows the ring in the liquid.
6. `generateMetadata`: title "The Rose Box · LAYL", the sentence as description. For an unknown item it calls `notFound()` too, otherwise the page "Not found" has no title.
7. **The browser gets the most one can take**, at most 50, not the stock. The page writes the number only at or below the warning level.

**Edge cases:** on offer and nearly gone at the same time · sold out (the real page comes in P2B-03, here the button is missing) · no photo · eight photos · name of 60 characters · Arabic · unknown address → 404.
**Commit:** `P1-09 one chocolate with its price (FR-ITM-01, 02)`

### P1-10 · Checking tools

1. `check-layout.mjs` and `check-glass.mjs` of the planning measured the preview. Their versions in `scripts/` measure the running app (`test:layout`, `test:glass`). **One list of all pages for all tools, `scripts/pages.mjs`:** each later task adds its pages there, with what a phone has to show before anything is scrolled. Every rule of the layout tool was tried with a fault put in on purpose.
2. `scripts/shots.mjs` (`npm run shots`): every page × two languages × two modes × 390 × 664, 360 × 600, 1440 × 900 into `shots/` (git-ignored), with `?at=20`. At most six pages at the same time.
3. `tests/e2e/a11y.test.ts`: axe on every page of that list, both modes, no finding.
4. Playwright projects: `phone-en` and `phone-ar` first (390 × 664, touch), then `desktop-en`. **WebKit** for both phone projects is a download of about 100 MB: **ask the client first**. Without a yes the projects stay on Edge, and PROGRESS says so.
5. **The sizes** of `test:layout` are the 13 of [DESIGN](../DESIGN.md#screen-sizes), from 320 to 2560 px, two of them once more with text at 200%. Two of the phones are iPhones, with the camera beside and the home line below the page (`Emulation.setSafeAreaInsetsOverride`). On all sizes the main action is visible without scrolling, except on a phone lying on its side and with text at 200% (FR-LNG-05).

**Done when:** all three tools find nothing on the pages that exist.
**Commit:** `P1-10 layout, contrast and screenshot tools (NFR-A11-05, NFR-UX-08)`

### P1-11 · Frame of the admin

**Read:** [DESIGN, Admin](../DESIGN.md#admin), [PAGES 4](../PAGES.md#4-admin). In the preview: `adm`, `bar`, `login`. **Files:** `app/[locale]/admin/login/page.tsx`, `components/admin/{frame,sidebar,table,save-bar,leave-guard,sign-in}.tsx`, `app/{admin,table}.css`, the sample page `/style/admin`

1. **Until P2C-01 nobody can sign in.** So the frame is shown on `/style` with sample entries. Below `/admin` there is no page but the sign-in, every other address answers 404. The panel layout comes with P2C-01. **There must never be a moment in which an admin page is open to everybody.**
2. **Sidebar** 216 px, seven entries, number of new orders as plain text. Staff see two. At its end name, "Open the shop", language, theme, "Sign out". Phone: a scrolling row on top, the current entry scrolled into view (only the row moves, never the page). `AdminFrame` puts everything around a page, so P2C-01 only has to ask who is there.
3. **`Table`**: takes columns and rows as children, real `<table>`. Below 700 px each row becomes a block by CSS (`data-label`), no second markup. The whole row is clickable through a link in the first cell: it reaches over the row and is cut off at the end of the table, because not every browser can place something inside a table row. Other links do not belong into a row, an action is a button in the last cell.
4. **`SaveBar`**: appears only with changes, `admin.save.count`, Discard, Save. Undo, Discard and Save take away the button that was pressed, so the title gets the focus.
5. **`LeaveGuard`**: `beforeunload` for closing the tab, and a dialog for links inside the app (`admin.save.leave*`). `SaveBar` brings it along. A button that leads away, such as "Sign out", gets `data-leaves` and is asked about too.

**Edge cases:** Back button with unsaved changes (the browser cannot be stopped reliably: keep the changes in `sessionStorage` and offer them again, or accept it and write it down. Decided for the simpler way: `beforeunload` plus links) · 100 new orders in the sidebar · an email address of 60 characters.
**Commit:** `P1-11 frame of the admin (FR-ADM-02, 03, 05, 06)`

### P1-12 · Icon, manifest, picture for shared links

1. **One icon for both languages:** the letter "L" of Bodoni Moda in `#fffaf3` on a square `#050202`, no rounded corners (phones round it themselves). `app/icon.svg` holds the letter as a path, because an icon cannot load a font. A small sharp script `scripts/icons.mjs` makes `apple-icon.png` (180), the icons 192 and 512 in `public/`, and `favicon.ico` for browsers that do not know SVG icons. The letter stands within the inner 80%, so the 512 is good for every shape of phone (`maskable`) too. It is a placeholder until P7-05.
2. **`manifest.ts`**: name from the settings, `display: standalone`, colours `#fffaf3`, the icons.
3. **`opengraph-image.ts`** for the shop and per item, both drawn by `server/share-picture.ts`: a cover on the still gradient of its ground, always the bright one, 1200 × 630, JPEG below 300 KB. **The shop shows its first box, not the wordmark as planned:** a messenger writes the name beside the picture anyway, in the language of the address, and letters in a picture would need two font files and a renderer that joins Arabic. Drawing takes 70 ms, several times as long as a page, and anybody can ask for a picture, also many at the same moment. So each picture is drawn once and remembered, and who asks meanwhile waits for the same drawing. `metadataBase` in the shop layout makes the addresses complete.
4. **`export const dynamic = 'force-dynamic'`** in `manifest.ts` and both `opengraph-image.ts`. They lie outside `[locale]/layout.tsx` or are treated like files, so Next.js would build them once, without database and settings, and never again.

**Edge cases:** an item without photo (only the gradient) · a photo with its own background (fills the picture) · an item that does not exist (404) · a shop without any box · the first place has no photo or is sold out (the box that really stands there first) · forty ask for a picture at once (one drawing) · a photo that cannot be read (nothing is remembered, the next one tries again).
**Done when:** `npm run build` works without a database, and a name changed in the settings appears in the manifest without a new build.
**Commit:** `P1-12 icon, manifest and share pictures`

### P1-13 · Real phones

Start as soon as P1-09 stands. One iPhone and one mid-range Android, with the client's help.

1. Finished build, not live reload: `APP_URL=http://<address of the PC>:3000` in `.env`, `npm run build`, `npm start`. PC and phone in the same Wi-Fi. Windows asks once about the firewall: that click is the client's.
2. Go through this list on both, upright and on its side, light and dark, and write the answers into PROGRESS:

| Question | |
|---|---|
| Does scrolling stay smooth? Is the phone warm after two minutes? Is the first picture there quickly? | |
| Do the boxes take turns smoothly, without a jump at the start or the end? | |
| Does the box stay as long as a finger rests on the stage? | |
| Does glass look like glass in Safari? | |
| Do Safari's own bars take the colour of the page, in both modes? | |
| Does our bar stay at the lower edge while the browser's bars come and go, **and after the keyboard was opened and closed**? | |
| Is it clear of the iPhone's home line, and the text clear of the camera when the phone lies on its side? | |
| Can everything be reached with the thumb of one hand? | |
| Android: does the Back button close the open menu and stay on the page? | |
| Menu opened and closed with the finger: does a frame stay around anything? Does the header still leave while reading on? | |
| iPhone with VoiceOver: where does it go on after the menu was closed? | |
| Does a swipe on the box ever trigger the browser's "back"? | |
| Text size of the phone set to large: does anything break? | |
| With a clock, twice: does a guest order one box in under 90 seconds (`NFR-UX-06`)? | |

3. Afterwards set `APP_URL` back to `localhost`.

Without the same Wi-Fi, and with HTTPS: `npm run phone` ([P5-00](5-figures-and-team.md#p5-00--a-public-address-for-the-phone)). It is slower than the shop will be, because every page takes the way over Cloudflare.

Without phones at hand: write "not checked on real phones" into HANDOFF and PROGRESS and bring it to the gate. Do not claim it.

### P1-14 · Loops 1 to 3 and score

As in [UX-LOOPS](../design/UX-LOOPS.md): home stage, item page, both frames. `/impeccable init` once (answers are in PRD and DESIGN), `/impeccable critique` at the end by an agent that did not build it. Target 34 of 40, no open P0 or P1. **A finding that would change the approved look is not built but put on the list for the client.**

### P1-15 · Phase review, gate 1, hand over

1. Reviewer on the whole phase. **All automated tests** against a finished build: `npm run check`, all browser tests, layout, contrast.
2. `HANDOFF.md` rewritten, `git tag phase-1`.
3. **Everything green: a new public repository on GitHub, and push** (the client, 2026-12-29). Before that:
   - Look once more for secrets, passwords and private data, in all commits, not only in the last one.
   - The ready-made skills in `.agent` and `.claude/skills` stay out, also out of the older commits. They are not ours, most of them do not say that they may be published, and the shop does not need them. On this PC they stay where they are. Our own `code-review`, `update-docs` and `agents/code-reviewer.md` go along.
   - Not possible from here? Save it on this PC and tell the client.
4. **Do not wait at the gate.** Phase 2 begins at once, the client looks at it by hand later.

---

## Edge cases

Each task lists its own. These concern all of them:

| Situation | Expected | Proof |
|---|---|---|
| JavaScript off or not loaded yet | Gradient, first box, texts, prices, links work | Browser test with `javaScriptEnabled: false` |
| No WebGL | Gradient instead of the liquid, everything else the same | `tests/e2e/ground.test.ts`, a canvas that gives no WebGL |
| Reduced motion, reduced transparency, high contrast mode | Calm, solid, readable | Browser tests with emulation |
| 320 px, 200% zoom, large text | No sideways scrolling, nothing cut off | `test:layout`, by hand |
| Switched language | Direction, fonts, texts change, the page stays | `tests/e2e/frame.test.ts` |
| Back button | Earlier page at its scroll position, the ground moves again | `tests/e2e/item.test.ts`, `ground.test.ts`, after more than 30 seconds `refresh.test.ts`, after "Chocolates" in the navigation `frame.test.ts` |

## Security

| Threat | Protection in this phase |
|---|---|
| Admin pages visible before the sign-in exists | Before P2C-01 there is no page below `/admin` but the sign-in itself, and a test says so. A layout that calls `notFound()` would protect nothing: Next.js runs the page below it all the same and sends its content along with the 404 (**checked**) |
| `/style` in production | 404. Tried on a finished build with `APP_ENV=production` on 2026-12-29: all three pages, both languages, and again with P2B-05 |
| Scripts from elsewhere | The policy in `proxy.ts` stays as it is. If something is blocked, change the code, not the policy |

## Ready for many

At most 200 KB of compressed script on arrival (`NFR-PRF-03`; an empty page has 160): check the network panel after P1-06, P1-08 and P1-09. Engine, dialog and phone menu are loaded on demand. Two queries for the home page: settings and items.

## Gate 1

The client opens home and one chocolate **on their own phone first**, then on a computer, in both languages and both modes, with the movement running and stopped. The question is not "do you like it?", that was answered, but **"is this what you approved, and what can we still take away?"** They said that some things may still have to be removed: ask for it here.

## Traps

- All of [DESIGN, technical traps](../DESIGN.md#technical-traps). The most expensive one: fading a slab or its parent makes the glass flat.
- `100vh` is taller than what a phone shows. Use `svh` for stages.
- `Price` is always left-to-right. A logical margin on it pushes the wrong way in Arabic.
- A phone that opens this PC over the Wi-Fi uses plain `http`. There `crypto.randomUUID`, notifications and copying to the clipboard are missing, and Google sign-in does not accept the address. That is not a bug of the shop.
- React Strict Mode mounts twice in development. The engine must survive register, leave, register.
- Tailwind only sees complete class names. Never build them from pieces.
- Before using an API of Next.js from memory, read its guide in `node_modules/next/dist/docs/`.
