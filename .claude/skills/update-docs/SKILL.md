---
name: update-docs
description: Brings the documents of this shop in line with what was really done. Use after every finished task, and at the end of every session and every phase.
---

# Update the documents

Somebody who has never seen this conversation must be able to go on from the documents alone. Write what is true now, not what was planned.

## 1. Find out what happened

`git status --short`, `git diff HEAD --stat`, `git log --oneline -10`, and the conversation: what was built, what was decided and why, what was tried and given up, what the reviewer found, what was not checked, what is blocked.

## 2. After every task, in the same commit

| File | What |
|---|---|
| `docs/PHASES.md` | The mark, with the date behind the name: `\| [x] \| P0-06 \| Small helpers with tests · 2026-12-28 \|`. Also `[~]` started and `[!]` blocked, with the reason. No task is deleted |
| `docs/PROGRESS.md` | One row on top of "Completed": task, files, numbers of the last test run, and `Reviewer: 2 rounds, 1 must (stock of equal lines), 2 should`. One row for every decision and every failed attempt. "Blocked", "Not checked yet" and "Environment status": what is solved goes away, what is new comes in |
| `docs/HANDOFF.md` | "Where we are" and "Next step". The client asked for this after every step |
| The document that was wrong | Where the code decided otherwise: REQUIREMENTS, ARCHITECTURE, DESIGN, PAGES or the phase file. Correct the sentence, do not add a note beside it |

## 3. At the end of a session or a phase, also

- **The whole of `docs/HANDOFF.md` is rewritten, not extended:** where we are, the very next step with its commands, what is blocked and who can solve it, what the client allowed, open questions, traps for the next session.
- `docs/PROGRESS.md`: the table "Status", and one entry on top of the "Work log".
- `CLAUDE.md`: the line "State".

## 4. Check

`node docs/reference/check-docs.mjs` must say "Everything fits together." It finds broken links, wrong IDs and texts that do not exist, not wrong sentences: read what you wrote once more.

## How to write

- Plain, short, exact: "Prices with an Arabic thousands mark are refused (`lib/money.ts`)", not "improved validation".
- Past tense for what was done, present tense for what is. Dates come from the clock of the computer.
- What was not checked is written down as not checked.
- No secret, no password, no customer's data. For authors and commit messages see the rule in `CLAUDE.md`, "How a task goes".
