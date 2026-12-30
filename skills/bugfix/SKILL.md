---
name: bugfix
description: "Use first, before reading code, whenever asked to fix a bug, an error, a crash, a failing test or a regression. Entry point that chains repro, pstack's bug-fix playbook for the root cause, a failing test first, the smallest fix, verify and review, ending in a ready PR."
---

# bugfix

Budget: before following any pack file, read sheepstack's `budget` skill (`../budget/SKILL.md` from this skill). Its limits win over the pack's.

The pstack playbooks below are in its `poteto-mode` folder: open them with `pack-lookup`.

1. **Reproduce.** Run `repro`. It reproduces the bug on the reported surface and hands back a failing regression test, or issue steps for a bug no test can catch, with its output.
2. **Find the root cause.** Follow steps 1 and 2 of pstack's bug-fix playbook, `playbooks/bug-fix.md` in that folder: form hypotheses, then rule them out with runtime evidence until one mechanism survives. Skip the hypothesis search when `repro`'s failing output already names the cause. If the fix crosses a function boundary, read pstack's `architect` first (`../architect/SKILL.md` from that folder), as the playbook's step 3 says. If the issue's `Plan:` line already holds a plan, follow it. Otherwise write the fix plan there, unless the fix spans areas; then stop: write the root cause into the issue, set its plan tier and `Plan: run deep-plan`, take its ready mark off, and hand it back to `dispatch`.
3. **Fix.** For a visible bug, start the base's side of the screen comparison as `feature` step 3 does. Commit the failing test first (for a bug no test can catch, the issue steps and PR evidence stand in for it), then the smallest fix the evidence justifies, under ponytail's rules (always on through its hook; in Codex, `$ponytail:ponytail` if its hooks aren't trusted). Fix the root cause, not the symptom.
4. **Quick look.** Run the original repro once on the same surface: it now passes. The full drive waits for reviewed code.
5. **Review.** Run `review` on the diff, fix the must-fix findings, then run `ship-pr` to open or join the batch PR as in pstack's `playbooks/opening-a-pr.md`, a draft until `ship-pr` step 5 marks it ready. If you're a worker, your `worker-kickoff` rules win.
6. **Verify.** For a bug no screen shows, the proof is the repo's fail-to-pass CI check showing step 3's test failing on the base and passing on the PR: `verify` reports pass and links that check run. If the app's CI has no fail-to-pass step, file one ticket for it with `ticket`. Once the review's fixes are pushed, run `verify` unless `review` step 6 already did. It attaches before and after evidence if a user would see the bug.

Reply with what was broken, the root cause, the fix, and the failing-then-passing output, pasted as it printed.
