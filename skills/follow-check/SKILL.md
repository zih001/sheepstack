---
name: follow-check
description: "A step of review, not an entry point. Checks the work step by step against the pstack playbook it named, then prints a receipt from the ship guard's log of the skills that really ran and the skill files really read, against what the PR or reply claims."
---

# follow-check

Budget: before following any pack file, read sheepstack's `budget` skill (`../budget/SKILL.md` from this skill). Its limits win over the pack's.

A claim that a skill ran is worth nothing until a log or an output shows it. This step compares the claims with both.

1. **Which playbook.** Find the pstack playbook the work named: the ticket's `Planned with:` line, the PR body, or the worker's first reply. None named: say so, and name the one in pstack's `playbooks/` that fits the work best.
2. **Step by step.** Open that playbook with `pack-lookup`. For each of its steps, mark it done (point at the commit, file, comment or output that shows it), skipped (with the reason given), or missing. A step counts as done only when something you can open shows it, not because a reply says so.
3. **Receipt.** Run `python3 <this skill's folder>/receipt.py`. It prints the skills the ship guard logged as run or typed in this session and the SKILL.md files opened with the file-reading tool. Compare it with every "Skills used" or "read:" claim in the PR body and in the replies. List each claim the receipt does not show. In Codex there is no receipt: say so, and for a Codex worker's reads, grep its event log (`scratch/codex-events.jsonl` or `scratch/agy-events.jsonl` in its clone) instead.

Reply with the playbook's steps marked done, skipped or missing, the receipt as printed, and the claims it does not back.
