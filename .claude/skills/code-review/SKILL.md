---
name: code-review
description: Reviews the code of a finished task or a finished phase of this shop before it is committed. Use after every task that changed code, and whenever a code review is asked for.
---

1. Stage the changes (`git add -A`) and start the agent `code-reviewer` with one sentence: *"Review task P3A-02, round 1. The changes are staged."* If it is not in the list of agents, start a general agent and tell it: *"Follow .claude/agents/code-reviewer.md exactly."*
2. When it is called, how many rounds there are and what happens with its findings stands in `docs/PHASES.md`, "The reviewer". What it checks stands in `.claude/agents/code-reviewer.md`.
3. Never review your own work instead. The second pair of eyes is the point.
