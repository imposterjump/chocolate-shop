# Improvement loops

The client asked for "several enhancement loops when it comes to user journey and UI/UX". This file says how a loop works and records every one, so that nobody repeats an experiment or brings back something that was removed on purpose.

> **No loops in Phases 6 and 7.** The look will change afterwards ([HANDOFF](../HANDOFF.md#the-look-will-change)). For the new one this file says what was tried, what disturbed people and why something was taken away.

> **The look was approved by the client on 2026-12-28** (loops l to o). Loops in the phases make pages simpler and smoother. They do not invent a new look. A finding that would change what was approved goes on a list for the client.

**Rule:** every phase with screens needs **at least three loops per page group** before it closes (`NFR-UX-03`). The first loop of a new page starts from [preview.html](preview.html), not from an empty page.

---

## How one loop works

1. **Look.** `npm run shots` for the page group: English and Arabic, light and dark, **first 390 × 664 and 360 × 600** (what a phone really shows while the browser's bars are visible), then the full length of the page, then 1440 × 900. Every state from [PAGES.md](../PAGES.md). Look at the pictures themselves, not at the code.
2. **Walk.** Do the task as one of the [people in the PRD](../PRD.md#3-people), on a phone, with the thumb of one hand, without touching anything the person would not touch. Count taps, hesitate where they would, open the keyboard where they would. Swipe. Press Back.
3. **Write down** what is wrong, each with a grade:
   - **P0** the task cannot be finished · **P1** many people will stumble · **P2** annoying or untidy · **P3** taste
4. **Fix** everything from P0 to P2. Prefer removing over adding.
5. **Check** with `npm run test:layout` and `npm run test:glass`.
6. **Record** it below: what was seen, what changed, what was kept on purpose.

### The three questions

| Loop | Question | Look especially at |
|---|---|---|
| 1 | **Is it clear?** | Does the page answer the customer's question from [PRD 4](../PRD.md#4-the-journey) **before anything is scrolled on a phone**? Is the main action obvious in three seconds, and under the thumb? Do the words match the [word list](../PAGES.md#words-we-use)? |
| 2 | **Is it calm?** | What can be removed? Is there one message at a time? Does the piece stand still, is the glass where it belongs, is there enough empty space? Put the page beside the preview |
| 3 | **Does it hold?** | Long Arabic names, 320 pixels, the phone on its side, the keyboard open, sold out, empty, slow network, keyboard only, movement stopped, large text at 200% |

**Then a pair of fresh eyes:** someone who did not build the page (another agent, or a new session) runs `/impeccable critique`. It scores ten rules from 0 to 4. **34 of 40 or more, and no open P0 or P1**, closes the page group. Otherwise there is a fourth loop.

---

## Log

### Rounds 1 to 6 · Pastry shop, "The Vitrine" · 2026-12-27 · rejected by the client

A white and blush design for the earlier brand. The client said: *"the design isn't as good, take inspiration from Cartier: static items with a dynamic background"*, and changed the brand to luxury chocolate. **The look is gone. Do not bring it back.**

What these rounds taught about the journey is still valid:

- Guests give email and phone at checkout, not at the door.
- "Earliest delivery" on the item and the choices at checkout come from the same function, so they never contradict each other.
- The price on the button is the price in the cart is the price on the order.
- Sold-out items are never recommended.
- An extra that needs a text asks for it at once: "What should the card say?"
- The date is the first question at checkout.

### Chocolate, loops a to f · 2026-12-27 · design preview

| Loop | What was wrong | What changed |
|---|---|---|
| **a** Idea and glass | The bevel of the glass was too thick and looked like plastic. The cart lay on top of the item slab: two panes at once. Edges of the photo shadows were visible on the liquid. The price stood on the item page three times. A white strip beside the stage | Bevel of 3 pixels that strengthens the light behind it. **The cart takes the place of the slab.** Shadows fade out softly. Price only at the size and on the button |
| **b** Phone | The bar with the button was see-through and text ran under it. Small photos lay over the slab. The ground ended behind the panel | Solid bar. Photos above the slab. The ground covers the whole stage |
| **c** Words and details | A bright fold passed behind the text. A white input on the dark stage. The thin lines of the font vanished. The old price came first. One chocolate appeared twice on the home page. Arabic names broke into two lines. A message covered the form. "New" was red | Dark gradient behind words. Fields are part of the glass. Fixed optical size. New price first. "New" is plain text |
| **d** Both languages, both themes, all sizes | Some texts on live tiles had only 2.35 to 1 contrast at the brightest moment | Contrast is measured in pixels at ten moments of the movement, not guessed. Lowest value now 5.3 |
| **e** Movement | Header too transparent over dark areas. Nobody had proven that the piece stands still | Header at 94%. Measured: piece 0% change, ground 28 to 41% every 2.5 seconds, 30 pictures a second, no frame above 50 ms |
| **f** Control and mistakes | No way to stop the movement. The chart had no other form. A deleted photo was gone at once | "Stop the movement", "Show as table", "Photo removed. Undo" in the save bar |

### Chocolate, loops g and h · 2026-12-27 · design preview

| Loop | What was wrong | What changed |
|---|---|---|
| **g** Missing states | No design for an item without a photo. Only one example of a sold-out item | The item's own ground as a still gradient, never a grey box with a camera. Two more chocolates |
| **h** Walked as a customer | **P0:** on phones the menu button did nothing. **P1:** the cart ignored what was added, so the total could not be believed. "+" opened the cart instead of adding. A returning customer had no way to sign in at checkout. A name tablet could be ordered without a name. **P2:** "Pieces sold" in the dashboard, although pieces are the chocolates inside a box. Red error text was unreadable on glass | Phone menu in the place of the slab. The cart, the totals, free delivery from the fourth item and the codes `WELCOME10` and `EVENING25` work in the preview. "Added to cart. View cart". One line "Sign in to use your saved addresses and codes." The missing name is asked for. "Sold". Errors on glass are ivory with an icon. A removed line stays as "removed. Undo". **The cart became a page instead of a layer**, simpler to build and the Back button works |

**Checks after loop h:** 480 page views (24 views of 11 pages, 2 languages, 8 widths, dark mode at two of them) without findings. 52 views of text on the moving stage, 10 moments each, lowest contrast 5.3. The whole journey from the first visit to the order clicked through by a script in both languages, on phone and desktop size, with every total compared: no difference.

**Not checked yet:** real phones, Safari, Firefox, screen readers, a native Arabic reader. No score yet: `/impeccable critique` runs on the real pages in Phase 1.

### Chocolate, loops i, j and k · 2026-12-27 · design preview

The client said: *"the most important thing for me is the mobile layout because most of the users that will use the website will be phone users."* So the preview was looked at again at the size a phone really shows, not at the size of its glass.

| Loop | What was wrong | What changed |
|---|---|---|
| **i** Phone first | **P0:** in a low window the first links of the phone menu could not be reached. **P1:** on the item page the sizes and prices lay below the first screen, and four sizes pushed everything else away. The total and "Place order" were at the end of a long page. The sentence with the earliest delivery came before the sizes and was not seen again. The keyboard hid the tablet while a name was typed. **P2:** the header took space while reading. The menu's links were at the top, far from the thumb. Swiping did nothing. Rows of tiles ended with a hole on tablets. Phone numbers inside Arabic sentences were turned round | **One bar at the lower edge with the next step, on every page.** Sizes side by side, all visible at once. "Earliest delivery" under the sizes. The header leaves and returns. Menu links low, near the thumb. Swiping changes the chocolate, mirrored in Arabic. A small tablet right under the field. One field per row at checkout, "Place order" is never greyed out and leads to the first missing field. "2 items, Show" as a last look at the order. Full rows at every width |
| **j** White and dark chocolate | **P1:** the stage was dark in both modes. On an iPhone the white bar of the browser stood above a dark stage and looked like a mistake, and light mode had nothing of the white and blush the client had chosen. Two inks and two kinds of buttons on one page | **Light mode flows in white chocolate, dark mode in dark chocolate.** One ink and one button per mode, on stage and paper. The glass is clear over white and smoked over dark. Switching melts one into the other |
| **k** Two fresh readers | One reader walked as the client and as each customer, one checked every rule of the server. **P1:** no card page. No "Today" among the days. A line with a name could not be corrected. An emptied cart still showed totals and "Checkout". The admin had no "Sign out". **P2:** the same chocolate up to three times on the home page. The logo crossed a bright fold and was hard to read for a moment (3.3 to 1) | Card page with "Change order" and "Pay cash on delivery instead". Today, with "Too late" and "Too early" as reasons. "Edit" and "Save changes". An emptied cart keeps only "Undo". Name, language, light or dark, "Sign out" in the admin. No chocolate twice. A soft veil behind the header. The rules for the server went into [ARCHITECTURE 7](../ARCHITECTURE.md#7-core-algorithms) |

**No longer so since 2026-12-30:** the links of the menu stood low, near the thumb (loop i). On their own phone the client found that menu "extremely big" and asked for a list from the top. Its last row ends at two thirds of the screen, so the thumb still reaches everything (P5C-03).

**Checks after loop k**

| Check | Result |
|---|---|
| The whole journey by touch on 4 phones: English and Arabic, 390 × 664 and 360 × 600, light and dark | 240 single checks, all right. 25 taps from the first visit to the order, everything typed and tried included |
| Layout: 25 views of 12 pages, 2 languages, 10 screen sizes, dark mode at two of them. 600 page views | Nothing found |
| Every text on the moving stage and on glass: 136 views, 3,092 texts, 10 moments each, white and dark chocolate | None below 4.5 to 1. Lowest 5.1 in dark mode, 6.7 in light mode |
| Text on paper | Lowest 5.86 to 1 |
| Errors planted on purpose (a bar that does not stick, a field of 15 px, a header that stays, a footer behind the bar, faint text) | All found by the checks |

**Not checked yet:** a real iPhone or Android phone, Safari, Firefox, screen readers, a native Arabic reader. The behaviour of the iPhone's bars and keyboard is known only from [reports of other developers](../PRD.md#10-sources).

### Chocolate, loops l to o · 2026-12-28 · design preview, version 2 · **approved**

The client looked at the preview and wrote: *"The application looks good when it comes to the phone, but … there is so many details that is unnecessary because the items in the whole store will be only 6 items. So it's too crowded"*, *"when I press on the cart, only 1 item appears and I have to scroll down for the other 4"*, *"let's make the current layout as the dark theme … one that is chocolatey and that has this drip of chocolate and the background moving … but with a more lighter and more bright theme"*, and *"let's make it 4 boxes … they should shuffle or circle in between them with a timer and with a loading and offloading animation."*

| Loop | What was wrong | What changed |
|---|---|---|
| **l** Six items | **P1:** pages built for a catalogue: categories, search, filters, offers band, news band, recommendations, own shop page, 13 items. The admin had pages for categories, extras and delivery | Four boxes and two small packs. **Home is stage, grid of six, one block about delivery.** The admin has seven entries, settings are one page, stock is one page with one Save. Removed parts: [REQUIREMENTS 6](../REQUIREMENTS.md#6-left-out-on-purpose) |
| **m** Cart | **P1:** of five items one was visible: large rows, a box around each picture, subtotal, delivery, VAT and hints took the rest | One row per item, 56 px. Head and foot are small, only the total stays. **Four rows at 390 × 664, six at 1440 × 900 without scrolling.** The slab is as high as its content |
| **n** Bright chocolate | The first light mode was plain white liquid: bright, but it could have been milk or silk | White chocolate **with ribbons of milk chocolate** (or raspberry, pistachio, saffron) that flow through it. Ink, glass and gradients follow. The former look is dark mode, unchanged |
| **o** Four boxes take turns | The visitor had to tap to see another box | Every 6.5 seconds the box sinks into the liquid, a ring runs out, the liquid takes the colour of the next box, the next box rises. The thin line under each name is the clock. Pause button, swipe, tap. |

**Checks of version 2**

| Check | Result |
|---|---|
| Layout: every scene, 10 screen sizes, 2 languages, dark mode at two of them. 792 page views | Nothing found |
| Text on the moving stage and on glass, 10 moments each | None below 4.5 to 1. Lowest 4.56 in light mode, 4.85 in dark mode. **Little room, measure after every change** |
| The whole journey by script on phone and desktop, both languages | 315 right, 0 wrong |

Two small corrections after these checks were looked at, not measured again.

**Not checked yet:** a real iPhone or Android phone (by us), Safari, Firefox, screen readers, a native Arabic reader.

### Phase 1, shop (home stage, chocolate page, frame), loop 1 · 2026-12-28 · by the builder

Question: clear

Looked at: home, one chocolate, phone menu, "not found", error. 390 × 664 and 360 × 600 first, then 1440 × 900, both languages and modes, as somebody who comes from a link and asks: what is it, what does it cost, when can it be there?

- **P1** The 24 hours, new since the client's message of 28 December, stood below the first screen at 360 × 600. *The chocolate stands a little smaller on its page (244 instead of 272 px at 390), so name, price, the 24 hours and the button are seen at once.*
- **P2** A pressed link showed nothing until its page was there. *A thin line runs below it.*
- **P2** At the limit of the quantity nothing said why. *The reason stands above the bar, and the bar grows upwards, so nothing moves under the thumb.*

Kept on purpose: at 320 × 480 one may have to scroll. Changing the language begins with the first box.

### Phase 1, shop, loop 2 · 2026-12-28 · by fresh eyes (an agent that built nothing, `/impeccable critique`)

Question: calm

Looked at: the same pages in a finished build, as a first visitor, as Omar who wants his box now, and with a screen reader's eyes. **26 of 40.** No P0.

- **P1** For 0.7 s of every turn "See it" already led to the next box while the old one was still seen: 6 of 6 taps opened the wrong one. *Link and price belong to the box one sees.*
- **P2** Taps on the lines were lost while a box turned. *The last choice counts.* · Back forgot the box. *It is remembered.* · The veil of the header lay over the title, its letters looked like a gradient. *It ends above.* · The menu lay on top of the slab. *The slab hides.* · The lines below the boxes were too pale, 1.6 to 1. *Darker.* · Back on an Android left the page with the menu open. *It closes the menu.* · The sentence at the limit moved the button. · "Try again" looked dead. *The thin line runs in it.*
- **P3** Hairlines of the title vanished on ordinary computer screens. *The finest letters only on fine screens.* · Minus and plus stood lower than the number. *Centred.* · Prices were read out as «درهم 155». *In the order of the language, «155 درهم».*

Kept on purpose: the small photos stay pale until they are chosen. The questions about the approved look went on the list for the client.

### Phase 1, shop, loop 3 · 2026-12-29 · by the builder and the reviewers, then the same fresh eyes

Question: holds

Looked at: names of 35 letters, 320 px, the phone on its side, text at 200%, zoom, a tab in the background, two fingers, a second tab, photos that come late or never, no connection, no JavaScript, movement stopped, keyboard only.

- **P1** The boxes stopped for good when no other photo had arrived. *They ask again and go on.* · In a hidden tab the clock ran on. *It waits.* · Nobody could enlarge the stage with two fingers. *Allowed.*
- **P2** The reason at the limit covered the line with the 24 hours, and scrolling did not help. *Room below the last line.* · A finger on the small photos held the page. · After Back another photo was marked than the one on the stage. · A box opened in a second tab stopped the boxes in the first. *All solved.*
- **P3**, by the fresh eyes: the liquid beside the box opened the chocolate · "Only 3 left" could mean pieces · "Add to cart" did not end where the texts end · "Stop the movement" broke into two lines at 360 px · the error page did not take the focus. *All solved, "Only 3 boxes left".*

Kept on purpose: the error page outside the shop has no link, "Try again" is its one action.

**Score: 35 of 40** by the same fresh eyes, after 26 and 33. No open P0, P1 or P2. Open: **P3** changing the language on the page of a chocolate sets the quantity back to 1, comes with the rest of that page in P2B-03 · whom to write to stands only in the footer. The questions about the approved look are on the list for the client in [HANDOFF](../HANDOFF.md#about-the-look-when-the-client-has-seen-phase-1).

### Phase 1, frame of the admin, loops 1 to 3 · 2026-12-28 and 29 · by the same fresh eyes and the reviewer

Question: clear, calm, holds

Looked at: sign-in, sidebar, table, save bar and the question before leaving on the sample page `/style/admin`, in the same sizes, languages and modes. It is judged as a tool, not as a brand. No P0 and no P1 in any loop.

- **Loop 1**, 28 December, **27 of 40. P2** The row of pages on the phone gave no hint that it goes on. *It fades where it goes on.* **P3** "Sign in to the shop" sounded as if it were for customers. *"Team sign-in".* · «مالك» and «موظف» are words of a form. *«الإدارة», «فريق العمل».* · Dark dialogs had no edge. *A thin line.*
- **Loop 2**, 29 December, **29 of 40. P2**, by the reviewer: an email of 60 characters pushed the last column out of the page. *Long addresses break.* **P3** Undo and Discard lost the focus. *The title gets it.* · The error page outside the shop did not take the focus. *It does.*
- **Loop 3**, 29 December, **29 of 40. P2** After a wrong password the next one was typed behind the old one. *It replaces it.*

Kept on purpose: numbers in tables stand at the start, like their headings. An unknown address of the admin shows the page of the shop until P2C-01, before that there are no pages to go back to.

**Score: 29 of 40**, no open P0, P1 or P2. **That is below the 34 we aim for, and a fourth loop cannot change it:** the points are missing for things that do not exist yet. Saving that answers, errors at the fields and a way out of an error come with the first pages (P2C-01 to 06), search with orders and clients (P4B-01, P4B-05), help with P6-08. So the frame is scored again in P2-01 and in P4-01.

### Phase 2, shop and admin, loop 1 · 2026-12-29 · by the builder

Question: clear

Looked at: home, one chocolate, editor, stock, list and sign-in, 390 × 664 and 360 × 600, both languages and modes. Two walks with one thumb: a gift for tomorrow with a name on it, and the owner who changes one of five photos.

- **P2** Five taps change one photo, but after the photo was selected "Replace" lay half behind the bar. *The buttons of a photo come into view, and nothing one reaches stands behind the bar.*

Without a finding: the gift. Price, "tomorrow" and the button are seen at once.

### Phase 2, shop and admin, loop 2 · 2026-12-29 · by the builder

Question: holds

Looked at: the same pages at 320 × 480, 844 × 390 and 1440 × 900, a shop on its first day without any chocolate, a phone without a connection, and two people of the team who sign in within the same browser.

- **P2** On a phone lying on its side one photo of the editor filled the screen. *As many side by side as there is room for.* · The stock page without a chocolate was an empty list. *It says so.*

### Phase 2, shop and admin, loop 3 · 2026-12-29 · by fresh eyes (an agent that built nothing, `/impeccable critique`)

Question: calm, and once more clear

Looked at: everything above as a gift buyer, as the owner and as staff, with mistakes made on purpose. **Shop 34 of 40, no P0 or P1. Admin 29 of 40, one P1**, so the admin gets a fourth loop.

**Shop**
- **P2** The example in the empty field looked like a name that is already set. *"For example Sara".* · "Make it a gift" began 9 px above the bar, so nobody saw that there is more. *At 390 × 664 its words begin above the bar for every chocolate, at 360 × 600 for those whose sentence fits into one line. For that the chocolate is 20 px smaller.* On a still lower screen (375 × 553) one has to scroll.
- **P3** open: single chocolates show one dome and cost 140 for 15 pieces, that is clear only with the real photos of the box (P7) · small steps along the ribbons in light mode, to be looked at on a real phone first (P1-13).

**Admin**
- **P1** "Back" on the phone threw away everything that was typed, without a question. *It waits in the tab and is there again when one returns.*
- **P2** "Discard" stands beside "Save" and took everything at once. *"Changes discarded. Undo".* · Without an answer the stock page said "something went wrong" and was locked. *It says what to do: press Save again, nothing is counted twice.* · After a few taps nobody knew which number it had been. *"was 14" beside it.* · "Turn on the landing page" sounded like a switch, and nobody said where the other box goes. *"Place on the landing page", "The Evening Box moves to place 4".* · "Forgot password" had no way back. *It has.* · What is missing for the shop was only listed at the switch. *The empty fields say it too, and one lands in the first.*
- **P3** solved: the sign-in in the other language · "Replace" stays in its place while a photo is on its way · hidden chocolates are "not in the shop" on the stock page too · your own name stands beside "Sign out".

### Phase 2, admin, loop 4 · 2026-12-29 · by the builder, then the same fresh eyes

**33 of 40** after the second look, from 29, with small points only. Then, together with what the reviewer found in the code:

- **P1**, by the reviewer: what came back after "Back" was wrong when something had been sold meanwhile, when the page had been loaded again, or when a photo was still on its way. *The editor knows which stock was shown when somebody began to type, compares with that one and takes off what was sold since. It brings things back once, when the page opens. Every photo has a key of its own.*
- **P3** After "Back" nobody knew what had become of the changes. *The next page says it, with the name of the chocolate: they wait in the editor, or the numbers of the stock page were not saved.* · Without an answer the editor said "something went wrong on our side". *"No clear answer came. Press Save again, nothing is saved twice."* · A sentence on the stock page explained what one sees anyway. *Removed, so one row more fits.* · At 320 px "Save" fell alone into a second line, and «أضف إلى السلة» broke into two. *Both stay together.*
- **Caused by this loop and found by measuring:** in the tighter space of the first loop the shine of the pistachio dome came behind the Arabic wordmark on narrow phones, contrast 3.65. *Below 380 px a chocolate without small photos stands 8 px lower.*

**The third look: admin 34 of 40, shop 34 of 40**, target 34, no P0 or P1. The shop had 35 and lost one point to the 8 px: they put the small photos of other chocolates over the large one. What this look found was corrected afterwards and is covered by tests, but not scored again:

- **P2** The answer to saving a new chocolate is lost, as in a lift. The bar says "Press Save again", and then it was there twice; with a photo it said "We cannot find this" although it was for sale. *Every save carries a key, as on the stock page: the shop recognises the second try and changes nothing. Until the answer is there nothing can be changed, also after "Back" or when one was signed out in between.*
- **P2**, by the reviewer of the whole phase: after a lost answer "Discard" showed the old price although the new one was in the shop. *It asks the shop first, and offers no "Undo", because that could count twice.*
- **P3** solved: the 8 px only where there are no small photos · after a save without an answer "Back" claims nothing, because nobody knows · a photo that was still on its way is named as not kept · the message names the chocolate that waits.

Open, from this look: a few seconds later nothing in the list shows that a chocolate has unsaved changes (**P3**).

Open, all **P3**: how one gets a photo without a background is written nowhere (with the real photos, P7) · the price stands far down the page of a chocolate · which chocolates can carry a name is only seen on their own page.

### Phase 3, cart, checkout, card, order, codes, settings, loop 1 · 2026-12-29 · by the builder
Question: clear
Looked at: every page when its task was built, and all of them together at the end, 390 × 664 first, English light and Arabic dark.

Each page answers its first question before anything is scrolled, and the next step stands under the thumb. What this loop changed on the way stands in the rows of [PROGRESS](../PROGRESS.md) for P3B-01 to P3C-02.

### Phase 3, loop 2 · 2026-12-29 · by fresh eyes (an agent that built nothing, `/impeccable critique`)
Question: calm
Looked at: a gift in Arabic, a pickup by card that is declined, and the settings on a phone, as a customer and as the owner. **Shop 32 of 40, admin 33**, no P0, no P1. Everything it named is changed unless it stands under "Open":

- **P2** "Next" on the keyboard sent a form that was half full. *It goes to the next field.* · The page asked where to find us, although one had to choose. *"Which branch?"* · Without an answer the page said what had not happened instead of what to do. *"Press Place order again, nothing is ordered twice."* · After a declined card "Pay in cash instead" lay behind the bar. *It comes into sight.* · A code that had ended was "On" in the list. *"Ended", and nobody can choose a last day that is over.*
- **P3** The plus went on beyond the last box and complained afterwards. *It stops there and says why.* · "Close" led from the cart back into the checkout. *Never any more.* · The total in the cart did not say that a discount was in it. · A cancelled order still said "Delivering to". · An empty "Find my order" said that there is no such order. · Amounts of a code without a currency, optional fields that did not say so, two hints that said the same.

### Phase 3, loop 3 · 2026-12-29 · by the builder, the reviewer, then the same fresh eyes
Question: holds
Looked at: a name of 57 letters, an address of 113, a branch with a long name, 320 and 360 px, the page as low as with an open keyboard, an answer that takes 5 seconds while somebody presses again, text at 200% and the phone on its side (`test:layout`, 1,044 views).

- **P1**, found by a picture that looked wrong: when a device takes the graphics away for a moment and gives them back, the chocolate behind the pieces stayed away until the page was loaded again. *It comes back by itself, with a new canvas. A test ends the graphics process of the browser.*
- **P2** On a low page a field stopped half behind the bar. *There is room for the bar, and for more of it while it says something.* · A second Enter took the discount away that the first one had brought. *The focus goes to the line, not to "Remove".*
- **P3** A closed day without a date vanished while the page said "Saved". *It is named like any other empty field.* · "10 am" was torn over two lines. *It stays together.* · "Value" of a code and the fee did not say that they are dirhams. · "Next" stopped at the rows of the settings that are closed. · While orders are paused the sentence in the cart was squeezed beside the total. *It has a line of its own.*

**The second look: shop 35 of 40, admin 35**, target 34, no P0, no P1. What this look found is corrected as written above, covered by tests, but not scored again.

Open, all **P3**: without a connection the page says so on top, and the bar says "Press Place order again" although that cannot help yet · the checkout has no way to ask a question · the settings are one long page without a shortcut to a part · "Orders from" and "At most" do not say that they are dirhams, the sentence above them does.

For the client, not scored: Dubai is chosen already at the checkout. With none chosen nobody sends a box to the wrong emirate, but everybody has one tap more · the boxes behind a running order go on taking turns, although another one was ordered.

### Phase 4, welcome, account, order desk, clients, emails, loop 1 · 2026-12-30 · by the builder
Question: clear
Looked at: every page when its task was built, then all together, 390 × 664 and 360 × 600 first. The order desk as the kitchen with full hands.

- **P1** On a slow phone somebody types and ticks before the page has started, and that was lost without a word. *It counts now, everywhere.*
- **P2** The page of an order jumped to its beginning whenever it was loaded again. *Only after a link.* · A device whose address had changed would have got no message any more, and nobody would have known. *The old one is forgotten, the new one takes its place.*

### Phase 4, loop 2 · 2026-12-30 · by fresh eyes (an agent that built nothing)
Question: calm
Looked at: somebody who comes back, a gift in Arabic, the kitchen with full hands, the owner in the evening. **Shop 32 of 40, admin 27**, no P0, four P1, eleven P2. All repaired:

- **P1** Two quick taps sent an order out, and that email nobody can take back. *The next step rests for a moment, also when a colleague made the last one, and a delivery that would leave a day early asks first.* · "Tell the customer" was offered where nothing is sent. *Only where there is something to tell.* · "Order it again" was missing on the page of a delivered order. *It is the main action there, for guests too.* · A refused "Save" did not show where. *It goes to the field.*
- **P2** Grey buttons that did not say why. *They answer.* · The note of the team far below. *Under the status.* · Names in the other script turned sentences around, in the list, the history and on paper. *They stand for themselves.* · The buttons of a long dialog lay out of sight. *They stay at its lower edge.* · A cancelled order had no way on, its email still named the time. *"See all chocolates", and no time.* · An old gift was ordered again without a look at its card. *The cart shows the words.*

### Phase 4, loop 3 · 2026-12-30 · by the builder, the reviewer, then the same fresh eyes
Question: holds
Looked at: names of 57 letters, Arabic and English in one text, 320 px, an open keyboard, text at 200%, a second document in the same tab, two devices at one order.

- **P1** A double tap answered "Send it out today?" by itself. *The question rests as well.* · Something ticked early in "Make it a gift" took away the name before it, and what waited in the tab. *Found by the reviewer, it only adds now.*
- **P2** What was on its way stood above what has to be prepared. *What has to be made comes first, also in a search.* · "The customer hears nothing" was untrue when the owner had moved the time of day. · A row of the stock grew under the thumb when its name takes two lines.
- **P3** Tabs were cut off at the edge, now they fade · the bar with "Save" came up under a thumb that was still tapping on the plus of the stock, *now its place is free from the start, and messages like "Saved" stand in it* · a blue cross in the search · "Saved" was missing after a dialog that closes · names and times were torn in two beside an open order · very large text lost its end in the list.

**The second look: shop 34 of 40, admin 31. The third: shop 36, admin 33. A short fourth, at the admin only: 34.** Target 34. What the fourth found (a second tap after one second still hit "Save") was repaired after it and not scored again.

Open, all **P3**: after a step no link leads to the next order, the list begins with it · the time that was agreed is not on the page of an order that is late · a message about a wrong field speaks to the customer, also in the dialog of the team · the history says that details were changed, but not that it was the time · the totals of one client jump sideways on a phone · two switches of the same row of settings pressed before the page has started: the first one springs back, visibly · the email to the team does not name the buyer of a gift.

**The clock**, measured by a program on a phone with a slow connection (150 ms, 1.6 Mbit/s, processor four times slower), twice each: somebody who comes back needs **4 taps, no typing and 6.8 seconds of waiting**, a guest **10 taps, 62 letters and 7.0 seconds**. That fits into 30 and 90 seconds. With a hand and a watch nobody has done it yet (P1-13).

### Phase 5, dashboard, export, team, loop 1 · 2026-12-30 · by the builder
Question: clear
Looked at: every page when its task was built, 390 × 664 and 360 × 600 first, both languages and modes. The dashboard on a first day, with one single order, with one day of 1,027,320 dirhams beside small ones, with everything sold out, and with 53 lines that need attention. The team with the longest names we have.

- **P1** On a phone a tap on a row did nothing any more in every list of the admin, after the tables had been changed for the dashboard. *Repaired, a browser test noticed it.*
- **P2** The box above the highest bar covered "Show as table". *It leaves it free.* · After a change of the period the chart still pointed at the old place, so somebody who cannot see it could hear a wrong sum. · Two sums are called "Sales". *A line says what the difference is.* · With an unsaved number "Export" asked whether the changes should be lost. *The link stays on the page now.*
- **P3** "Free on average" for an average of 0. · With very large letters numbers and dates stuck out of the page.

### Phase 5, loop 2 · 2026-12-30 · by fresh eyes (an agent that built nothing)
Question: calm
Looked at: the evening of the owner on a phone, who reads the figures, repairs what needs attention and exports the orders, and the first day of somebody who was invited. **29 of 40**, no P0, no P1, eight P2, nine P3. Target 34, so everything it named was changed unless it stands under "Open":

- **P2** The sign-in had ended meanwhile, and "Save" took everything away that had been typed, without a word. *It stays, and the bar says "You are signed out".* · "Make staff" pressed twice made an owner again. *The button rests, and the answer says who is what now.* · "The invitation is on its way", although nothing changes for somebody who is in the team already. *It says so.* · An invitation with a slip in its address could not be taken back. *"Take back the invitation".* · A used link looked valid until a password was typed. *It says so at once, and the email says where to sign in later.* · The totals in the Excel file add up to more than the sales. *A column "Sales".* · "Clients" on the dashboard does not follow the period. *"All clients", the number of the period comes with P5C-09.* · "Export" during a search gives everything. *"Export all".*
- **P3** «المبيعات في اليوم» reads like «مبيعات اليوم». · "12 sold" did not say since when. · The link to an email that was not sent led to the top of the order, one and a half screens too high. · Prices of extras were missing in the file. · Nothing said that a new role signs somebody out. · One's own line in the team had no mark, the hint about the language of the invitation was missing.

### Phase 5, loop 3 · 2026-12-30 · by the builder, the reviewer, then the same fresh eyes
Question: holds
Looked at: every button of the team pressed twice in a row, an invitation to somebody who was switched off or is a customer, the link of an invitation opened twice, a sign-in that ends in the middle of an input, "Save" without a connection, the longest names. **32 of 40.** All eight P2 of loop 2 are gone, one P1 was new:

- **P1** "Switch on" pressed twice made somebody an owner: after the first tap the row was new, and "Make owner" stood under the finger. *As soon as the list has changed, every button of the team rests for a moment, not only the one that was pressed.*
- **P2** "Take back the invitation" pressed twice also reached the next person. *The same rest.*
- **P3** Whoever invites somebody who was switched off was not told that they can sign in again. *The answer says it.* · The page for a new password, loaded a second time, showed "Forgot password?" without a reason. *"Open the link in your email once more."* · "You are signed out" did not say what happens to what was typed. *"Sign in, then save here."* · Without a connection the page said that the fault was on our side. *"That did not work. Please try again."* · A customer who was invited under another name lost their own. *They keep it.* · The hint about the language of the invitation was hard to read. *One plain sentence.*

### Phase 5, loop 4 · 2026-12-30 · by the same fresh eyes, then the builder
Question: holds
Looked at: the points of loop 3 once more, with two and with three taps at different speeds, over a slow line, with Enter, on a phone and a laptop. **33 of 40.** All of them are solved, but the repair of the P1 went too far:

- **P2** Every button of the list rested after each answer, so a quick press on the next person was swallowed without a word: of three people who were switched off one after the other, the second stayed active. *"Switch off" and "Switch on" stand first now, always at the same place, so that nothing else ever comes under the finger, and only the button rests that was pressed. The whole list rests only after an invitation was taken back: there the next person moves up.*
- **P3** "Please try again" was followed by the same rest. *Not any more.* · Nobody told the owner that an invitation works for 24 hours only. *The answer says it.*

### Phase 5, loop 5 · 2026-12-30 · a short look at the team by the same fresh eyes, then the builder
Question: holds
Looked at: three people switched off in a row, once a second down to three times a second, two and three taps on every button, on phone and laptop, in both languages. **35 of 40**, no open P0, P1 or P2. How firm that is, in their words: a stricter judge could say 33 or 34. Dashboard and export were not scored anew.

- **P3** A third calm tap after "Take back the invitation" still reached the next person, on a laptop their "Make owner". And two invitations taken back quickly one after the other: the second stayed valid, without a word. *Nothing rests there any more. Every line closes instead, so that no button lies where the finger is.*
- **P3** Two rarer answers did not say that a link works for 24 hours. *They do.*

Open, all **P3**: "Export all" says nothing when the sign-in has ended meanwhile, because a link that stores a file cannot · "no password chosen yet" stays until the page is loaded again · a new password is typed once and hidden · a wrong name in the team can only be corrected by switching off and inviting again · an invitation that has run out looks like a fresh one · the team lies far down on the page of the settings, its own tab comes with P5C-08.

### Phase 5C, shop after the first feedback, loop 1 · 2026-12-30 · by the builder
Question: clear
Looked at: the walks of [the report](../feedback/2026-12-30.md#19-the-whole-journey-step-by-step) with counted taps, in the finished build at 390 × 664 and 360 × 600, and what each page has to load.

- **Somebody new**, from the first page until the order: 9 steps, that is 4 taps and 5 fields. Before the feedback it was 10. **Somebody who buys every week**, signed in: six boxes of three kinds until the order, 10 taps and 4 changes of the page. **"Where is my order?"**: 2 taps from the first page of the phone it was placed with, 3 from any other page. Signing in: 2.
- The pages load 175 to 184 KB of script, the limit is 200. With letters twice as large the header fits on all six pages that were tried.
- **Tried and taken out again:** fetching the cart ahead, so that it opens faster after "Add to cart". It takes 1.39 s on a fast line and on one with a delay of 150 ms alike: 0.9 s is the ring in the liquid, the rest the change of the glass. There is nothing to gain.

### Phase 5C, shop after the first feedback, loop 2 · 2026-12-30 · by fresh eyes (an agent that built nothing)
Question: calm
Looked at: somebody who gives chocolate for the first time (19 taps until the order), somebody signed in who needs six boxes (10), somebody who only asks where the order is (0 to 2), and every point of the client once more. At 390 × 664, 360 × 600 and 1440 × 900, in both languages, light and dark. **32 of 40**, no P0, one P1, eleven P2, five P3. Target 34, so everything it named was changed unless it stands under "Open":

- **P1** "Make it a gift" opened behind the bar of the phone. Nothing seemed to happen, so one pressed again and closed it. The same with "Choose a day and time", "Someone else will receive it" and a gift that is changed from the cart. *What a press opens comes into sight: its row goes up to the header, the rest follows. The words of a greeting card too.*
- **P2** One Back from the card page, and My orders showed a cancelled order over 169.50 that nobody had placed. *A card order that was given up without a payment is not in the list.* · Pressed "Sign in", and the strong button said "Continue as guest". *The first way to sign in is the strong button, the guest a quiet link.* · The box costs 165, the bar of the shop page said 195 without a word. *"with delivery, free from 4 boxes".* · Four orders on their way had the same large headline "We have your order" and needed two screens. *The headline is when it arrives, further ones are rows.* · A code of one's own, worth 25, lay three screens below "Place order". *It stands above the first question.* · "4 items" and «4 قطع» beside "a box of 15 pieces": as if one box were enough for free delivery. *"4 boxes", «4 علب», everywhere.* · While the boxes changed, the line of the next one was full already, then it jumped back. *It is empty during the turn, then it fills.* · On a laptop the arrow was missing on most pages, and where it stood it pushed the menu aside. *It stands in the margin, on every page but the first.* · "It arrives on 1 / January 2027". *"Friday, 1 January", never torn.* · Nothing in the cart said that the words on a card can be changed. *A small "Change".* · "or call us", without a number. *It calls.*
- **P3** After the last line was removed only "Undo" was left. *"See all chocolates" stands below it.* · "Sign in" twice while the menu was open. *Once.* · "A name in chocolate, Gift ribbon and Greeting card": capitals in the middle of a sentence. The owner chooses these names, so *they stand beside each other now, not in a sentence.* · "Please decide about the marked items", and nothing was marked. *It names the one it means.*

What held: loading the page again anywhere, Back, a declined card, cancelling, three quick taps on "Place order". The best page in their eyes: the shop page with plus and minus.

Open: whoever is signed in sees nothing of it at the top of a phone (P3), the name stands in the menu and the header has no room left · the menu still covers two thirds of the screen, eight rows that a thumb can hit need that · from box to box it takes 5.8 s: it stands for 4 s, as the client wished, and the approved turn comes on top · in Safari's engine, Back in the very moment in which the checkout appears makes the arrow of the cart forget the chocolate one came from, it leads to all of them then: a program is that fast, a person hardly.
**Not looked at:** a real phone, a screen reader, the keyboard alone, a phone on its side, a bad line, a shop that is sold out or paused, Google and Apple, the emails. The repairs have not been scored yet.

### Phase 5C, admin after the first feedback, loop 1 · 2026-12-30 · by the builder
Question: clear
Looked at: every page when its step was built, 390 × 664 and 360 × 600 first, then 1280 and 1440, both languages and modes, with letters up to twice as large. The dashboard on a first day without orders, for a time in which nothing was sold, and with one order of more than a million dirhams beside small ones. The lists with 50,142 orders.

- **Somebody calls and wants to cancel**, on a phone: the name, the order, "Cancel order", "Cancel order" once more: one field and three taps. Before the feedback cancelling was one of the choices behind "Change status".
- **P1** Search and filters did nothing on iPhones that stayed on iOS 16. *They do, and a test takes the function away that those phones do not know.* · After a "Save" with a mistake further up, the header of the phone covered the field, so nothing seemed to happen. *Every form leads to its mistake, into the middle of the screen.*
- **P2** With letters twice as large the list of orders was wider than the page. *It looks at the room it really has.* · Of two choices made before the page had started only the second counted. *Both.* · Safari's engine let the list jump to its top when an order was opened. *It stays.* · "What to make" was printed on black paper in dark mode. *On white.*

### Phase 5C, admin after the first feedback, loop 2 · 2026-12-30 · by fresh eyes (an agent that built nothing)
Question: calm
Looked at: the owner in the morning, somebody at the phone, somebody in the kitchen, and staff who may see only orders and stock. With counted taps: the figures of another time 1, from a number to its list 1, cancelling 7 on a phone and 5 on a laptop, from new to delivered 5, what goes to Sharjah 7 and 5, a code for the best client 8 and 6, a price 5 and 4, the stock 3, a pause 4, an invitation 7. Then every point of the client once more. **26 of 40**, no P0, two P1, nine P2, some P3. Target 34, so everything it named was changed unless it stands under "Open":

- **P1** An Arabic name in another spelling was not found: «ساره احمد» found nothing, although سارة أحمد had seven orders. *One spelling for all of them, in the database too, and José is also jose.* · The search stayed inside the tab that was open, so "omar" found nothing among the new ones. *New words look among all orders.*
- **P2** The number of a friend brought up the orders of somebody else, and the row did not say why. *"for Lina Haddad" stands in it.* · Beside the list an open order could not be closed. *A cross and Escape, and the row stays where it was.* · "Next due first" was not true, because the list goes by status first. *It says "those to make first".* · What is due tomorrow counted cancelled and unpaid orders. *It does not any more.* · No filter by delivery. *Delivered today, in 7 and in 30 days, and "late".* · An empty bar stood at the lower edge of stock, codes, chocolates and settings. *It is only there when it has something to say, and something new has "Save" from the beginning.* · A note for the team stood below "Tell the customer". *"Note for the team".* · A code that was given could not be taken back, and its page did not say who has it. *Both.* · Arabic headings touched the line below. *They have room.*
- **P3** "Waiting for payment" on the dashboard led nowhere. *It has a tab while an order waits.* · On a slow line the old figures stood there as if they were the new ones. *They step back until the new ones come.* · The price of a chocolate stood two screens down on a phone. *It comes right after the photos.*

What held: dark mode added nothing, staff had orders, stock and their own settings and never came to a wall, and of the client's points the look of the shop, cancelling for a caller and the settings were solved.

**Not looked at:** a real iPhone, the keyboard alone, printing. The repairs have not been scored yet.

### Kept on purpose

- **The first page shows the boxes, whatever is on its way** (`FR-HOM-01`). An order is one quiet word on the glass of a phone, the client had disliked it as the first thing after loading the page again.
- **An order that is not paid yet says "One step left: payment" there**, not "Pay". Its page offers paying and cancelling.
- **The card page keeps the language of the order.** The site of a real gateway does the same. Looked at again with P7-04.
- **Unsaved numbers of the stock page are not kept for "Back".** They are differences. Kept for later they could count twice, and they are a few taps. The next page says that they were not saved.
- "1 unsaved change" also when five photos have changed: it counts fields, and the photos are one.
- An empty sign-in field is answered by the browser, in the language of the browser. Phase 6 looks at it with the screen readers.

- **The boxes on the landing page change by themselves, because the client wants it.** It is the only place, and it can be stopped. Everything else waits for the visitor.
- A chocolate that stands is never animated, not even a little on hover. It moves only when it leaves or arrives.
- The cart shows no subtotal and no delivery row. Amounts are explained once, at checkout.
- No colour in the interface, although a page may look plain. A better photo is the answer.
- No dark stage in light mode and no light stage in dark mode, however good a single picture looks.
- No row of icons at the bottom of the phone. The lower edge belongs to the one next step.
- "Place order" is never greyed out. A grey button does not say what is missing.
- The hero shows no hint "swipe". The lines under it do the same with a tap, and a hint would be one more thing to read.

---

## Template

```
### Phase N, <page group>, loop <1|2|3> · YYYY-MM-DD · by <who>
Question: clear | calm | holds
Looked at: <pages, sizes (phone first), languages, light and dark, as which person>
Found: P1 … / P2 …
Changed: …
Kept on purpose: …
Score (last loop only): <n>/40, open: <P2/P3 list>
```
