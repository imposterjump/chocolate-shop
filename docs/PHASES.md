# Phases

The order of work. This file holds the overview, the way of working and the list of all tasks with their marks. **How to build each task, step by step, is in one file per phase** in [phases/](phases/). What a thing must do is in [REQUIREMENTS.md](REQUIREMENTS.md), how the system is built in [ARCHITECTURE.md](ARCHITECTURE.md), how it looks in [DESIGN.md](DESIGN.md) and [PAGES.md](PAGES.md).

> **The aim of every task:** production level, with the simplest and cleanest code that reaches it. Very secure, edge cases covered, ready for many people at once. The website is not complicated, and the code must not be either.

**Contents:** [Overview](#overview) · [How to work](#how-to-work) · [The reviewer](#the-reviewer) · [Definition of done](#definition-of-done) · [When to ask the client](#when-to-ask-the-client) · [All tasks](#all-tasks) · [Several agents](#several-agents)

---

## Overview

| Phase | What you can see afterwards | Details | Needed from the client |
|---|---|---|---|
| **0 Foundation** | The six chocolates listed in both languages, with and without Docker | [phases/0-foundation.md](phases/0-foundation.md) | A yes to start, Docker Desktop |
| **1 The look** | The approved preview as a real app: home stage with the four boxes, one chocolate, the frames of shop and admin, **on your own phone** | [phases/1-the-look.md](phases/1-the-look.md) | One iPhone and one Android phone |
| **2 The range** | Looking around works completely. The owner manages chocolates, photos and stock | [phases/2-the-range.md](phases/2-the-range.md) | Real items and photos help |
| **3 Ordering** | The whole way from the cart to the order page, delivered or picked up. Codes and settings | [phases/3-ordering.md](phases/3-ordering.md) | Answers to the [open questions](HANDOFF.md#open-questions-for-the-client) |
| **4 People and messages** | Google sign-in, account, the order desk, emails, notifications | [phases/4-people-and-messages.md](phases/4-people-and-messages.md) | Google sign-in details, by Phase 7 |
| **5 Figures and team** | Dashboard, exports, team | [phases/5-figures-and-team.md](phases/5-figures-and-team.md) | |
| **5C The first feedback** | What the client disliked when they tried it is gone: a way back, a shop page with plus and minus, "My orders", an admin that belongs to the shop | [phases/5c-first-feedback.md](phases/5c-first-feedback.md) | Trying it on their phone |
| **6 Hardening** | Proof that it is fast, safe and usable by everyone. A guide for the owner | [phases/6-hardening.md](phases/6-hardening.md) | Someone who reads the Arabic aloud |
| **7 Go-live** | The real shop, online | [phases/7-go-live.md](phases/7-go-live.md) | Domain, server, gateway, Apple, photos, legal texts |

After Phase 3 the shop can be shown from beginning to end. After Phase 5 everything exists, after 5C as the client wants it. Phases 6 and 7 make it safe to sell with.

**After Phase 7 the look will change,** the owner does not like it (2027-01-02). That is a phase of its own, which nobody has planned yet. Until then: [HANDOFF, The look will change](HANDOFF.md#the-look-will-change).

---

## How to work

**One agent works through the tasks in the order of the list.** Each task builds on the ones before it.

### One task

1. **Read** its section in the phase file, the requirements it names, and the documents under "Read" there. Everything needed is written down. Look there before asking.
2. **Build** it, in the order of its steps. Take names, values and signatures as they are written. If reality disagrees with a step (another API, a wrong value), follow reality, keep the goal, and correct the document in the same commit.
3. **Look at it** in the running app, if it can be seen: both languages, both modes, first at 390 × 664 and 360 × 600, then at 1440 × 900.
4. **`npm run check`** is green.
5. **The reviewer**, one or two rounds, see below.
6. **Commit** with the ID: `P2B-02 grid with live tiles (FR-HOM-04, 05)`. One task, one commit. A large task may have several, each of which works.
7. **Mark** it here: `[x]` and the date. One line in [PROGRESS.md](PROGRESS.md): what was built, what the reviewer found, what was decided, what was not checked. [HANDOFF.md](HANDOFF.md) says where we are and what is next, after every task.

### One phase

1. Read the whole phase file first, including its edge cases and traps.
2. All tasks.
3. Screens go through three loops, see [UX-LOOPS](design/UX-LOOPS.md). **Not in Phases 6 and 7:** the look will change afterwards, so only faults are repaired.
4. **The reviewer looks at the whole phase**, in Phases 3, 4 and 6 also `/security-review`.
5. The gate: each phase file ends with one. It is **shown** to the client in the running app, on a phone.
6. `HANDOFF.md` is rewritten, the state is tagged: `git tag phase-<n>`.
7. **Stop and wait for the client's yes** before the next phase.

**Marks:** `[ ]` open · `[~]` started · `[x]` done, with the date · `[!]` blocked, with the reason.

---

## The reviewer

A second agent with fresh eyes checks every task before it is committed: [.claude/agents/code-reviewer.md](../.claude/agents/code-reviewer.md). The client asked for it: it *"should loop after the task 1 or 2 times to check that the code that is submitted is clean or not, and is it overcomplicated or straightforward and simple."*

```mermaid
flowchart LR
  A[Task built,<br/>check is green] --> B[git add -A]
  B --> C{code-reviewer<br/>round 1}
  C -->|PASS| E[Commit]
  C -->|CHANGES| D[Fix, check again]
  D --> F{code-reviewer<br/>round 2}
  F -->|PASS| E
  F -->|SHOULD left| G[Fix it, or write the<br/>reason in the commit] --> E
  F -->|MUST left| H[Take the simpler way,<br/>prove it with a test] --> E
```

1. **When:** after every task that changed code or configuration. Not for tasks that only look, ask or write documents: these have a "–" in the list. Moving the starter (P0-03) counts as such: its code was tested before and is checked again by P0-05.
2. **How to call it:** start the agent `code-reviewer` with one or two sentences: *"Review task P3A-02, round 1. The changes are staged."* Do not explain or defend the code. It has to be understandable without you, that is part of the test.
3. **Round 1** always. **Round 2** when round 1 said CHANGES, and always for tasks marked **2×** in the list: money, stock, access, sign-in, payment, personal data. For round 2 say what was changed and where you disagree, with the reason.
4. **Not more than two rounds.** If a MUST is still open then, the approach is probably too complicated. Rebuild that part in the simplest way that meets the requirement, prove it with a test, and note it in PROGRESS. **Never commit with an open MUST.** If you cannot solve it, mark the task `[!]` and tell the client.
5. **Disagreeing is allowed,** once, with a reason. The documents decide, not the louder agent.
6. **Write down** in PROGRESS: `Reviewer: 2 rounds, 1 must (stock of equal lines), 2 should`. The same finding three times becomes a rule in [ARCHITECTURE 5](ARCHITECTURE.md#5-code-rules) or an automatic check.
7. **At the end of a phase** the same agent looks at everything together: *"Review phase 3, round 1. The phase before is tagged phase-2."* Again one or two rounds.

If the agent is not in the list of agents (it is loaded when a session starts), start a general agent and tell it: *"Follow .claude/agents/code-reviewer.md exactly. Review task …, round 1."*

---

## Definition of done

**A task** is done when
- it does what "Done when" says in the phase file, seen in the running app,
- its rows in the table "Edge cases" have a test or a check that was really made,
- every state of the page in [PAGES.md](PAGES.md) exists, not only the happy one,
- on a phone the main action and the first answer are visible without scrolling, and `npm run test:layout` finds nothing (from P1-10 on),
- `npm run check` is green, the reviewer has passed it,
- nothing is left half done without a line in PROGRESS.

**A phase** is done when all its tasks are, the loops are logged, the reviewer passed the whole phase, the gate was shown and the client said yes, the documents are up to date and the state is tagged. The client let two gates go in advance: after Phase 1 and after Phase 3 the work goes on without waiting (2026-12-29, [HANDOFF](HANDOFF.md)).

**Report honestly.** What was not checked is written down as not checked.

---

## When to ask the client

**Already decided, do not ask again:** the look in both modes (approved 2026-12-28, stays until the new one after Phase 7), six boxes of 15 pieces with four of them on the landing page, delivery or pickup, at least 24 hours ahead, the simple cart, the technology, the order of work, the reviewer. Assumptions are listed in [PRD 6](PRD.md#6-assumptions); build them as written.

**Ask first, one clear question with a recommendation:** at every gate · before the first commit, and before anything is pushed anywhere · before installing or downloading something that is not in the starter · before deleting or changing files we did not create · when a requirement is wrong or two contradict each other.

**Everything else: decide, write it down in PROGRESS, go on.**

---

## All tasks

**[x] means: built, tested by programs, read by the reviewer. It does not mean that a person has tried it.** The client did once, on 2026-12-30, and that became Phase 5C. Of nothing have they said that it works ([HANDOFF, Not tested by hand](HANDOFF.md#not-tested-by-hand)).

**Size:** S, M, L compare the tasks with each other. **Review:** how many rounds at least. "–" means nothing to review.

### Phase 0: Foundation

| | ID | Task | Covers | Size | Review |
|:-:|---|---|---|:-:|:-:|
| [x] | P0-01 | Check the PC · 2026-12-28, Docker and WSL 2026-12-30 | | S | – |
| [x] | P0-02 | Version control · 2026-12-28 | | S | – |
| [x] | P0-03 | Move the starter into the project · 2026-12-28 | NFR-MNT-03 | S | – |
| [x] | P0-04 | Settings in `.env` · 2026-12-28 | NFR-SEC-04 | S | – |
| [x] | P0-05 | Database and mail · 2026-12-30 | | S | – |
| [x] | P0-06 | Small helpers with tests · 2026-12-28 | BR-01, 14, 24 | M | 1× |
| [x] | P0-07 | Contracts: results, errors, types, limits · 2026-12-28 | NFR-MNT-01 | S | 1× |
| [x] | P0-08 | Photo service and photo address · 2026-12-28 | FR-AMN-09, NFR-PRF-04 | M | 2× |
| [x] | P0-09 | Sample data · 2026-12-28 | | M | 1× |
| [x] | P0-10 | The list of six · 2026-12-28 | | S | 1× |
| [x] | P0-14 | One box of 15, pickup, 24 hours: the data and the contracts, new rules of the client · 2026-12-28 | BR-30, 31 | M | 2× |
| [x] | P0-11 | Docker for real · 2026-12-30 | NFR-OPS-01, 02, NFR-REL-03 | M | 1× |
| [x] | P0-12 | Reviewer tried out, two old skills adapted · 2026-12-28 and 30 | NFR-MNT-02, NFR-REL-06 | S | – |
| [x] | P0-13 | Phase review, gate 0, hand over · 2026-12-30, approved, not tested by hand | NFR-MNT-04 | S | phase |

### Phase 1: The look

| | ID | Task | Covers | Size | Review |
|:-:|---|---|---|:-:|:-:|
| [x] | P1-01 | First parts and the page `/style` · 2026-12-28 | NFR-LEG-01, NFR-UX-05 | M | 1× |
| [x] | P1-02 | Parts for choosing and typing · 2026-12-28 | NFR-A11-03 | L | 1× |
| [x] | P1-03 | Dialog, short message, bar at the lower edge · 2026-12-28 | FR-ADM-04 | M | 1× |
| [x] | P1-04 | The moving ground · 2026-12-28 | FR-LNG-06, NFR-PRF-05, NFR-REL-05 | L | 1× |
| [x] | P1-05 | Stage, piece and slab · 2026-12-28 | NFR-UX-02 | M | 1× |
| [x] | P1-06 | Frame of the shop: header, phone menu, footer · 2026-12-29 | FR-LNG-02 to 07 | L | 1× |
| [x] | P1-07 | Page changes, focus, not found, error, offline · 2026-12-29 | NFR-UX-07 | M | 1× |
| [x] | P1-08 | Home stage: four boxes that take turns · 2026-12-29 | FR-HOM-02, 03, BR-17 | L | 1× |
| [x] | P1-09 | One chocolate: stage, photos, price · 2026-12-29 | FR-ITM-01, 02 | M | 1× |
| [x] | P1-10 | Checking tools · 2026-12-29 | NFR-A11-05, NFR-UX-08 | M | 1× |
| [x] | P1-11 | Frame of the admin · 2026-12-29 | FR-ADM-02, 03, 05, 06 | M | 1× |
| [x] | P1-12 | Icon, manifest, picture for shared links · 2026-12-29 | | S | 1× |
| [!] | P1-13 | Real phones · waits for one iPhone and one Android phone of the client | NFR-PRF-01, 05 | M | – |
| [x] | P1-14 | Loops 1 to 3 and score · 2026-12-29 | NFR-UX-01, 03, 04 | M | 1× |
| [x] | P1-15 | Phase review, gate 1, hand over · 2026-12-29 | | S | phase |

### Phase 2: The range

| | ID | Task | Covers | Size | Review |
|:-:|---|---|---|:-:|:-:|
| [x] | P2A-01 | Rule: totals · 2026-12-29 | BR-02 to 07 | M | 2× |
| [x] | P2A-02 | Rule: times, never earlier than 24 hours · 2026-12-29 | BR-11 | M | 2× |
| [x] | P2A-03 | Rules: codes and statuses · 2026-12-29 | BR-15, FR-DSC-03 | S | 1× |
| [x] | P2B-01 | Query of the shop: order, notes, offers · 2026-12-29 | BR-18 to 22, BR-28 | M | 1× |
| [x] | P2B-02 | Grid with live tiles, "From our kitchen to your door" · 2026-12-29 | FR-HOM-04 to 06 | M | 1× |
| [x] | P2B-03 | One chocolate, complete · 2026-12-29 | FR-ITM-03 to 09, BR-12, 13 | L | 1× |
| [x] | P2B-04 | About us and legal pages · 2026-12-29 | FR-HOM-07 | S | 1× |
| [x] | P2B-05 | Titles, sitemap, data for search engines · 2026-12-29 | NFR-SEO-01 | S | 1× |
| [x] | P2C-01 | Team sign-in and roles · 2026-12-29 | FR-ADM-01, NFR-SEC-01 | L | 2× |
| [x] | P2C-02 | The access test · 2026-12-29 | NFR-SEC-01 | M | 2× |
| [x] | P2C-03 | List of chocolates, remove and restore · 2026-12-29 | FR-AMN-01, 06 | S | 1× |
| [x] | P2C-04 | Editor: texts, price, stock, places · 2026-12-29 | FR-AMN-02, 03, 08, 10, 11 | L | 2× |
| [x] | P2C-05 | Editor: photos · 2026-12-29 | FR-AMN-04, 05, 09 | L | 2× |
| [x] | P2C-06 | Stock on one page · 2026-12-29 | FR-AST-01 to 04 | M | 2× |
| [x] | P2-01 | Loops 1 to 3 · 2026-12-29 | NFR-UX-03, 04 | M | 1× |
| [x] | P2-02 | Phase review, gate 2, hand over · 2026-12-29, approved, not tested by hand | | S | phase |

### Phase 3: Ordering

| | ID | Task | Covers | Size | Review |
|:-:|---|---|---|:-:|:-:|
| [x] | P3A-00 | Several branches · 2026-12-29 | BR-31 | S | 1× |
| [x] | P3A-01 | Quote · 2026-12-29 | FR-CRT-05, 06, BR-13 | M | 2× |
| [x] | P3A-02 | Place an order, delivery or pickup · 2026-12-29 | BR-08, 11, 14, 16, 23, 25 to 27, 31, FR-PAY-01 | L | 2× |
| [x] | P3A-03 | Many at the same moment. Written 2026-12-29, proven on PostgreSQL 18 · 2026-12-30 | NFR-SCL-02, NFR-REL-01, FR-DSC-05 | M | 2× |
| [x] | P3A-04 | Change a status, cancel · 2026-12-29 | BR-09, 10, 15, 29 | M | 2× |
| [x] | P3A-05 | Payment and the minute timer · 2026-12-29 | FR-PAY-03, 04, NFR-SEC-02 | L | 2× |
| [x] | P3A-06 | Limits against misuse · 2026-12-29 | NFR-SEC-03 | S | 2× |
| [x] | P3A-07 | Sample orders and first load test · 2026-12-29 | NFR-PRF-02, NFR-SCL-03 | M | 1× |
| [x] | P3B-01 | Cart · 2026-12-29 | FR-CRT-01 to 09 | L | 1× |
| [x] | P3B-02 | Checkout: delivery or pickup, and the four questions · 2026-12-29 | FR-CHK-01 to 06, 16, NFR-PRV-01 | L | 1× |
| [x] | P3B-03 | Checkout: code, amounts, placing the order · 2026-12-29 | FR-CHK-07, 08, 10 to 15, FR-DSC-01, 03, 04 | L | 2× |
| [x] | P3B-04 | Card page · 2026-12-29 | FR-PAY-02, 03, 05, 06 | M | 2× |
| [x] | P3B-05 | Order page and receipt · 2026-12-29 | FR-ORD-01 to 03, 05, 06, 08, BR-07 | L | 2× |
| [x] | P3B-06 | Find my order, running order on the home stage · 2026-12-29 | FR-ORD-04, FR-HOM-01 | S | 2× |
| [x] | P3C-01 | Discount codes in the admin · 2026-12-29 | FR-ADC-01, 02 | M | 1× |
| [x] | P3C-02 | Settings · 2026-12-29 | FR-ASE-01 to 05, 07 | L | 1× |
| [~] | P3-01 | The whole way, tested in a browser · 2026-12-29. *The 90 seconds by hand wait for a phone* | NFR-UX-06 | M | 1× |
| [x] | P3-02 | Loops 1 to 3 · 2026-12-29 | NFR-UX-03, 04 | M | 1× |
| [x] | P3-03 | Phase review, security review, gate 3, hand over · 2026-12-30 | NFR-SEC-03 | M | phase |

### Phase 4: People and messages

| | ID | Task | Covers | Size | Review |
|:-:|---|---|---|:-:|:-:|
| [x] | P4A-01 | Google, Apple and the demonstration sign-in · 2026-12-30 | FR-ENT-03, 04 | M | 2× |
| [x] | P4A-02 | Guest orders move into the account · 2026-12-30 | FR-ENT-06 | M | 2× |
| [x] | P4A-03 | Sign-in in the shop, welcome slab, inside Instagram · 2026-12-30 | FR-ENT-01, 02, 05, 07, 08 | L | 1× |
| [x] | P4A-04 | Account · 2026-12-30 | FR-ACC-01, 03 to 05, NFR-PRV-02 | L | 2× |
| [x] | P4A-05 | The shop knows its customers · 2026-12-30 | FR-CHK-09, FR-DSC-02, FR-HOM-08, FR-ACC-02, FR-ORD-07 | M | 2× |
| [x] | P4B-01 | Order desk: list and new orders · 2026-12-30 | FR-AOR-01, 05 | L | 1× |
| [x] | P4B-02 | Order desk: one order · 2026-12-30 | FR-AOR-02 to 04, 07, 08, 11 | L | 2× |
| [x] | P4B-03 | Edit the details · 2026-12-30 | FR-AOR-09, FR-ORD-08 | M | 2× |
| [x] | P4B-04 | Slip and preparation list · 2026-12-30 | FR-AOR-06, 10 | M | 1× |
| [x] | P4B-05 | Clients · 2026-12-30 | FR-ACL-01 to 03 | M | 2× |
| [x] | P4C-01 | The emails · 2026-12-30 | FR-NTF-01 | L | 1× |
| [x] | P4C-02 | Sending, results, "Send again" · 2026-12-30 | FR-NTF-04, NFR-REL-02 | M | 1× |
| [x] | P4C-03 | Browser notifications for customers and team · 2026-12-30 | FR-NTF-02, 03, 05 | M | 2× |
| [x] | P4-01 | Loops 1 to 3, the clock · 2026-12-30 | NFR-UX-03, 04, 06 | M | 1× |
| [x] | P4-02 | Phase review, security review, gate 4, hand over · 2026-12-30, approved, not tested by hand | NFR-SEC-03 | M | phase |

### Phase 5: Figures and team

| | ID | Task | Covers | Size | Review |
|:-:|---|---|---|:-:|:-:|
| [x] | P5-00 | A public address to try the shop on a phone · 2026-12-30 | | S | 1× |
| [x] | P5A-01 | Queries for the figures · 2026-12-30 | FR-ADB-01, 04, 05, 06, BR-21 | M | 1× |
| [x] | P5A-02 | Dashboard · 2026-12-30 | FR-ADB-01 to 06 | L | 1× |
| [x] | P5A-03 | "84 sold so far, in 61 orders" on each chocolate · 2026-12-30 | FR-AMN-07 | S | 1× |
| [x] | P5A-04 | Export · 2026-12-30 | FR-EXP-01, NFR-OPS-03 | M | 2× |
| [x] | P5B-01 | Team · 2026-12-30 | FR-ASE-06 | M | 2× |
| [x] | P5-01 | Loops 1 to 3 · 2026-12-30 | NFR-UX-03, 04, 05 | S | 1× |
| [x] | P5-02 | Phase review, gate 5, hand over · 2026-12-30, let through in advance, not tested by hand | | S | phase |

### Phase 5C: The first feedback

Came in on 2026-12-30, after the client had used the shop for the first time ([FEEDBACK](FEEDBACK.md)). It needed no gate of its own to begin: they wanted it built as soon as Phase 5 was finished. **They let Phases 6 and 7 begin on 2027-01-02**, and said of nothing that it works.

| | ID | Task | Covers | Size | Review |
|:-:|---|---|---|:-:|:-:|
| [x] | P5C-01 | Light first, four seconds, a clearer line · 2026-12-30 | FR-LNG-04, FR-HOM-02 | S | 1× |
| [x] | P5C-02 | Header: arrow, bag, "Sign in" · 2026-12-30 | FR-LNG-08, FR-CRT-11, FR-ENT-01 | M | 1× |
| [x] | P5C-03 | The menu, the words, somebody to call · 2026-12-30 | FR-LNG-06, 07, FR-ORD-05, 09 | M | 1× |
| [x] | P5C-04 | Shop page with plus and minus, first page, "Continue shopping" · 2026-12-30 | FR-LST-01 to 03, FR-HOM-04, FR-CRT-01, 10 | L | 1× |
| [x] | P5C-05 | My orders, and the boxes always stay. **Then the copy for their phone** · 2026-12-30 | FR-HOM-01, 08, FR-ENT-01, 02, FR-ORD-04, FR-ACC-01 | L | 2× |
| [x] | P5C-06 | One order: cancel for a caller, all orders of this client, dates · 2026-12-30 | FR-AOR-02, 04, 12, 13 | M | 2× |
| [x] | P5C-07 | List of orders: find, sort, filter · 2026-12-30 | FR-AOR-01 | L | 1× |
| [x] | P5C-08 | The admin in the look of the shop, "You and this device" · 2026-12-30 | NFR-UX-02, FR-ADM-02, 06 | L | 2× |
| [x] | P5C-09 | Dashboard in cream cards · 2026-12-30 | FR-ADB-01 to 06 | L | 1× |
| [x] | P5C-10 | Clients: sorting, both contacts · 2026-12-30 | FR-ACL-01 | S | 1× |
| [x] | P5C-11 | Loops, and the three walks again · 2027-01-02 | NFR-UX-03, 04, 06 | M | 1× |
| [x] | P5C-12 | Review, the copy for their phone, gate 5C, hand over · 2027-01-02 | | S | phase |

### Phase 6: Hardening

| | ID | Task | Covers | Size | Review |
|:-:|---|---|---|:-:|:-:|
| [x] | P6-01 | Many people at once, two copies of the app · 2027-01-02 | NFR-PRF-02, NFR-SCL-01, 03 | M | 1× |
| [!] | P6-02 | Speed on a real phone · all that works without one is done, 2027-01-02. Waits for the phones of the client | NFR-PRF-01, 03, 04, 05 | M | 1× |
| [x] | P6-03 | Security · 2027-01-02 | NFR-SEC-02 to 04 | L | 2× |
| [!] | P6-04 | Usable by everyone · keyboard, zoom, contrast and axe are done, 2027-01-02. The screen reader waits: NVDA is a download, VoiceOver needs an iPhone | NFR-A11-01, 02, 04 | M | 2× |
| [!] | P6-05 | Other browsers, and everything switched off once · the second half is done, 2027-01-02. Firefox waits for a yes to the download, Safari, Samsung Internet and Instagram for real phones | FR-LNG-05, NFR-REL-02, 05 | M | 2× |
| [x] | P6-06 | Backup and restore · 2027-01-02 | NFR-REL-04 | M | 1× |
| [!] | P6-07 | The Arabic is read aloud · waits for somebody who grew up with it | FR-LNG-01, 02 | S | – |
| [!] | P6-08 | Guide for the owner · the text is done, 2027-01-02. The pictures wait for the new look, the name for the server, and somebody has to try it | | M | 2× |
| [x] | P6-09 | Tidy up · 2027-01-02 | NFR-MNT-01 | M | 1× |
| [x] | P6-10 | Phase review, security review, gate 6, hand over · 2027-01-02 | NFR-SEC-03 | S | phase |

### Phase 7: Go-live

| | ID | Task | Covers | Size | Review |
|:-:|---|---|---|:-:|:-:|
| [!] | P7-01 | Server, domain, HTTPS, test address · the files and the release are done and played through on this PC, 2027-01-02. Caddy is a download, server and domain are the client's choice | NFR-OPS-01, 02 | L | 2× |
| [ ] | P7-02 | Google and Apple for real | FR-ENT-03, 04 | M | 2× |
| [ ] | P7-03 | Real email | FR-NTF-01 | S | 1× |
| [ ] | P7-04 | Real payment gateway | FR-PAY-07 | L | 2× |
| [ ] | P7-05 | Name, items, photos, legal texts | NFR-LEG-02 | M | 1× |
| [!] | P7-06 | Nightly backup and a watchful eye · the backup with its encrypted copy is done, 2027-01-02. Where it goes and who is told wait for the client | NFR-REL-03, 04 | M | 1× |
| [ ] | P7-07 | Rehearsal | NFR-UX-06 | M | – |
| [ ] | P7-08 | Opening day, gate 7 | | S | phase |

---

## Several agents

Not needed. One agent in order is the normal way, and the simplest. If the client wants to go faster, **two agents at most, in Phases 2 to 5**, after the A tasks of the phase are committed: one takes the B tasks, one the C tasks. Then:

- Each works in its own `git worktree` with its own `.env`: another port in `APP_URL` and another database name. **Otherwise the tests of the two delete each other's data.**
- Only the first one changes the database, `components/ui`, `components/stage` and `globals.css`.
- Each task still goes through the reviewer. Merge one branch after the other, `npm run check` after each merge.
- `PHASES.md`, `PROGRESS.md` and `HANDOFF.md` are written by the first one only.
