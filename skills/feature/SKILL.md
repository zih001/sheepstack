---
name: feature
description: "Use when building a feature or any planned code change from an issue or spec. Entry point that chains deep-plan, pstack's feature playbook, ui-design, verify and review into one path, ending in a ready PR."
---

# feature

Budget: before following any pack file, read sheepstack's `budget` skill (`../budget/SKILL.md` from this skill). Its limits win over the pack's.

The pstack playbooks below are in its `poteto-mode` folder: open them with `pack-lookup`.

1. **Read the acceptance list** in the issue or spec, and the project's `AGENTS.md`.
2. **Plan.** Every ticket is planned before it's built. If the ticket has no plan yet, have the planner its `Model:` line names run `deep-plan`, then build from that plan.
3. **Build.** If the project's verify manifest has a command that draws only the base's side of the screen comparison, start it in the background now. Follow pstack's feature playbook, `playbooks/feature.md` in that folder: trace the subsystem, name the data shape, write the throughput checkpoint, build in small verified commits. The ticket's `Check:` line belongs to `verify`'s subagents: while building, drive only the part you are changing. Read pstack's `architect` (`../architect/SKILL.md` from that folder) before coding whenever the change crosses a function boundary, as the playbook's step 2 says, unless `deep-plan` already set the shape. Budget's subagent cap applies: if you can't spawn, own the diff yourself, as the playbook's step 4 allows. Skip `arena` and `interrogate` unless the owner asks. Run `reuse-first` before you add a part, text or kind. Keep to ponytail's rules for the smallest complete change: always on through its hook in Claude Code and in Codex once its hooks are trusted in `/hooks`; otherwise `$ponytail:ponytail`.
4. **Look.** Run `ui-design` if the change alters how a screen looks.
5. **Quick look.** Check the changed part once on the real surface, without running `verify`: the full drive waits for reviewed code.
6. **Review.** Run `review` on the diff, fix the must-fix findings, then run `ship-pr` to open or join the batch PR as in pstack's `playbooks/opening-a-pr.md`, a draft until `ship-pr` step 5 marks it ready. If you're a worker, your `worker-kickoff` rules win.
7. **Verify.** Run `verify` once the review's fixes are pushed, unless `review` step 6 already did. It drives the real surface with the app's own verify skill, drafting one if the app has none, and attaches before and after evidence for anything a user sees. For a change no screen shows, a green fail-to-pass CI check on the PR, with a new test failing on the base, is the evidence `verify` links.

Reply with what you built, what you chose and why, and what you verified on the real surface.
