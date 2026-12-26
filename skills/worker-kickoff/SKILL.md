---
name: worker-kickoff
description: "Use whenever you hand a ticket to another agent (a subagent, a cloud session, a Codex task) or start work on a ticket yourself as a worker. Writes the brief: pstack's worker.md plus one PR that closes the issue, status in the PR, merge only small fixes."
---

# worker-kickoff

Budget: before following any pack file, read sheepstack's `budget` skill (`../budget/SKILL.md` from this skill). Its limits win over the pack's.

The worker's contract is pstack's `worker.md`. This skill only says what to add. Never paste `worker.md` into the kickoff.

Find its folder (`poteto-mode`) once, with sheepstack's `pack-lookup` skill.

A lead that starts the worker's session (a coordinator opening a thread, a lead spawning a subagent) puts the kickoff in that first message. A worker whose first message already names the ticket, model and batch treats it as the kickoff and writes none of its own; anything missing, it takes from the issue and the bullets below, and a missing model from `dispatch`'s table: the issue's build tier and vendor. If the session runs a different model than the kickoff names, switch when the harness allows it (Claude Code `/model`); otherwise carry on and note the model in the PR body. The lead should start the session on the right model so this doesn't come up.

Write the kickoff in this order, and keep it under 25 lines:

```
Read <path>/worker.md before anything else.

Goal: <one sentence, from the issue>
Issue: <link, one per ticket in a group>. Done when: <the issue's `Done when` list, verbatim>. Check: <its `Check` line>
Model: <tier, model, effort from dispatch>
Budget: <path to sheepstack's skills/budget/SKILL.md>. Its limits win over any pack's.

- Work in your own worktree (or the clone `dispatch` gave you), and open or join the batch PR with `ship-pr` (`/sheepstack:ship-pr`, Codex `$sheepstack:ship-pr`). Its body says "Closes <issue link>" for each ticket.
- Push once per change, not per commit: each push starts CI. After a review, collect every fix before you push. Before each push, commit, then have a T3 subagent (`dispatch`'s table; `verify`'s, if it is running) run all the repo's fast checks (the ones its `AGENTS.md` names, else the tests of the files you touched) on the diff, each once, and return only what failed. A clean review is no substitute.
- Anything wrong outside the ticket: `follow-ups` steps 1 and 2 say whether to fix it here or list it (`/sheepstack:follow-ups`, Codex `$sheepstack:follow-ups`). File no issue for it.
- Keep status in the PR body. If the ticket must wait for another, follow `pause`. When done, leave one comment on the issue that links the PR.
- Merge only a small fix, under `ship-pr`'s rule. The owner merges everything else.
- App-specific scripts, facts and configs go in the app repo (its `AGENTS.md`, its verify folder), never in sheepstack.
- Run short single commands: `git -C <dir> …`, not `cd <dir> && …` chains, heredocs or `for` loops over a `$var`, which always prompt. Fetch several issues in one call (`gh issue list --search`, or one `gh api graphql` query with the numbers written in).
- Scratch goes in the app repo's git-ignored `scratch/`, never in sheepstack or a commit.
- If you change anything a user sees, attach before and after screenshots to the PR.
- Path: `/sheepstack:feature` for a planned change, `/sheepstack:bugfix` for a bug (Codex: `$sheepstack:feature`, `$sheepstack:bugfix`). For docs and chores, build it, run `verify`, then `review`, then `ship-pr` step 5. For a refactor, follow pstack's `playbooks/refactoring.md` steps 1 to 5 and 7 (pin behavior with a test first, name the missing structure and the target shape, with pstack's `architect` if it crosses a function boundary, subtract before adding, migrate callers and delete the old API, revert if it doesn't read simpler), and run `verify` before `review`. For research or a decision, follow pstack's `playbooks/investigation.md`, or `playbooks/prototype.md` when running something settles it, and post the answer on the issue: no PR, unless the answer is a change, which goes back to `ticket`.
```

A Codex or Gemini worker that `dispatch` starts only edits: give it the lines above the bullets and none of the bullets, add no check, size list, screenshot or verify step of your own (the lead checks the Done-when list), and end with the ending its worker step gives.

Add only facts the worker can't find in the repo's `AGENTS.md`: the branch to start from and the batch branch for `ship-pr` (neither for a Remote Control or cloud session: it can push only its own branch, so it opens its own PR), a pack skill to run, as its exact call (`/plugin:skill` for Claude Code, `$plugin:skill` for Codex; pstack skills don't auto-load, so also give their path), or a file to read first. Leave out the method. The worker and the packs own that.
