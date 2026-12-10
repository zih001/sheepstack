---
name: trim-prose
description: "Use when agent-facing prose changes or has grown: a SKILL.md, AGENTS.md, CLAUDE.md, rules, playbooks, a spec doc or new code comments. Deletes what restates code or docs, turns enforceable rules into checks, and keeps only judgment calls. review and skill-graph call it."
---

# trim-prose

Budget: before following any pack file, read sheepstack's `budget` skill (`../budget/SKILL.md` from this skill). Its limits win over the pack's.

1. **Scope.** The files your caller names. On its own, take the agent-facing files changed on this branch (`git diff --name-only <base>...HEAD`). Record their total bytes.
2. **Follow pstack's `no-prose` steps 1 and 2** (slash-only: read its `SKILL.md` by path, and the owner can type `/pstack:no-prose`). Classify each claim, delete what restates code, docs or another skill, and encode what a script can check where the repo keeps its checks (in sheepstack, `skills/skill-graph/graph.py`). Keep operational and safety rules until a real check replaces them. Change wording, never what a step does. A step that would do something new goes through `feature`.
   In a spec doc, also delete work logs (dates, commits, test names, who did what) and build plans, since the issue, the PR and git hold those. A spec says only how things are now. Before you delete a plan that has no issue, file one with `ticket`.
   **Report mode** (when `review` calls it): list the deletions and checks with `file:line`, and edit nothing. The author decides, and a small fix stays small.
   **Code comments** the diff adds: follow pstack's `no-comments` instead (read by path; in Codex, its Comment Sicko is `agents/comment-sicko.md` beside pstack's `skills/`, run as a fresh subagent). Keep `shortcut:` lines, which ponytail's debt list reads. CI's `comment-cap` already fails long comments; this catches one-liners that state assumptions or decisions the owner never made. Report mode applies here too.
3. **Stop there.** Its steps 3 and 4 (a blinded ablation over 9+ runs with a cross-vendor judge) run only when the owner asks for them by name.

Reply with the bytes before and after, each deleted or encoded claim with `file:line` and one line on why, and the checks you added.
