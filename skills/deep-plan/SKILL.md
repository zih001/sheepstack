---
name: deep-plan
description: "Use before building any ticket: every ticket is planned, by the planner its Model line names. The author (elephant) writes the plan with Elephant Goldfish and pstack, then fresh read-only reviewers (goldfish) check it cold."
---

# deep-plan

Budget: before following any pack file, read sheepstack's `budget` skill (`../budget/SKILL.md` from this skill). Its limits win over the pack's.

Elephant Goldfish (egm) splits planning in two. The **elephant** holds the context and writes the plan. The **goldfish** reviewers see only the plan and the files it cites. sheepstack uses three egm skills: `egm-draft` (elephant), `egm-review` (goldfish) and `egm-resolve` (elephant).

egm and pstack skills are slash-only. An agent can't call them as tools, so read the `SKILL.md` and follow it in the same thread. Find it with sheepstack's `pack-lookup` skill.

**Size rule.** For a small plan, do passes 1 and 2 by hand. A normal plan runs all four by hand. A big plan (many areas, new architecture) runs all four through egm.

1. **Plan (elephant).** Write the plan in the issue body, or the PR body when there is no issue, and cite files by path. Name people as `ticket`'s **Names** line says. Never commit a plan file, because shipped plans pile up. When a pass needs a file (egm reads one), draft it in the working repo's git-ignored `scratch/` and paste the result back into the issue.
   - When the plan spans 2+ PRs, follow pstack's multi-phase plan playbook (`playbooks/multi-phase-plan.md` in the `poteto-mode` folder), with issues in place of its plan file. The parent issue holds the overall plan, the PR order, the files each PR may touch, and the decisions. Each PR is a child issue filed with `ticket`, with its own Goal, Done when (the playbook's verification boxes), Check and Model line, and a `Plan:` line that links the parent. Mark each child blocked by the children it waits on in the playbook's dependency graph, with `ticket`'s **Epic and board** commands. Also link two tickets when one moves, deletes or rewrites code the other edits, or when one's "Done when" measures what the other changes; two edits in different places of a file are not linked.
   - For a big plan, follow egm's `egm-draft` (the person can type `/egm:egm-draft`). It asks the owner questions, so if no one is there, write the plan yourself to egm's `resources/document_standards/feature-spec-standard.md`.
2. **Check (goldfish).** For a small or normal plan, once the plan is in the issue, run `ticket` step 5's spec review again (another vendor is the goldfish); if it's skipped, give a fresh read-only subagent only the plan and the cited files. It lists gaps, wrong assumptions and risks, each with the line it's about. For a big plan, follow egm's `egm-review` with `TargetFile=<plan>`, `GoldfishContext=<the cited files>` and `Step=uninterrupted` (typed as `/egm:egm-review <plan> uninterrupted`).
3. **Re-plan (elephant).** Revise the plan. Under a `Review` heading at its end, list each finding as fixed or rejected, with a one-line reason for each rejection. For a big plan with the owner present, follow egm's `egm-resolve` instead.
4. **Final check (goldfish).** A second fresh read-only reviewer reads the revised plan cold, checks that the fixes landed, and changes wording only.

Then stop: write the plan into the issue, edit no code, and mark the ticket ready: the board's ready Status (sheepstack's `board`), and the repo's ready label if it has one (`gh label list`, a name starting `ready`). The builder that `dispatch` names builds from it. A multi-PR plan also waits for the owner's go, as the playbook says; then the children, never the parent, get the ready mark; a builder starts a child only once its blockers have merged. Each child is its own PR (`ship-pr` step 3). The lead hands each ready child to `dispatch`, so builders work child by child. A worker continues its `worker-kickoff` path.
