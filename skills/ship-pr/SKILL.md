---
name: ship-pr
description: "Use when a worker starts a ticket, when a branch conflicts with main, or when a PR is ready to merge or hand to the owner. One worktree per ticket, one squashed PR per batch, the project's Merge rule decides what merges itself after an independent review (small fixes by default). Starts with `prune`."
---

# ship-pr

Budget: read `../budget/SKILL.md` before pack files. Its limits win.

A `Merge rule` section in the project's `AGENTS.md` or shared session instructions says what merges itself. It overrides the small-fix list and any `Risky paths` line saying a change waits, never step 5's three conditions. Without it, only **small fixes** merge themselves. The owner reviews and merges the rest.

Small fixes need all three, beyond doubt:

- Fixes, docs or chores for one ticket or `follow-ups` group, no features
- One area, at most about 100 changed lines outside tests and 5 files
- No risky path (per `pre-sign`), new dependency, schema, public interface, config or CI change

Name people in the PR title, body, comments and squash message as `ticket`'s **Names** line says.

1. **Sweep first.** Run `prune` (`/sheepstack:prune`, Codex `$sheepstack:prune`).
2. **One worktree per ticket or group.** Skip this in cloud sessions, `dispatch` clones or the ticket's worktree. Use ticket names for branches. Prefer harness worktrees (`claude --worktree <ticket>`, subagent `isolation: worktree`, Codex app Worktree mode). Otherwise run `git worktree add ../<repo>.wt/<branch> -b <branch> origin/<default branch>` outside the repo.
3. **Find the batch.** Every PR opens as a draft with the kickoff's build `Model:` line under `## sheepstack`. Small fixes, `follow-ups` groups, `deep-plan` children and unblocked tickets open separate PRs. Otherwise use the kickoff's batch branch, defaulting to the same-area open PR. If none, or it's past about 400 changed lines or 5 tickets, open another. Otherwise merge your branch into it, push and add `Closes <issue>`, summary, `Model:` and `verify:` lines to its body. Batch PRs follow pstack's `playbooks/opening-a-pr.md` with a line per ticket. One PR per batch overrides “keep unrelated work out”.
4. **Update only when needed.** Leave a branch that is only behind as it is. `git fetch` and merge `origin/<default branch>` only for conflicts, landed changes the diff or checks need, or branch rules or CI requiring it (`gh api repos/{owner}/{repo}/pulls/<n> --jq .mergeable_state` says `behind`, or `dirty` on conflicts). If CI doesn't test the merged result (GitHub `push`, unlike default `pull_request`), update once just before merging or handing off.

   Once others push, never rebase or force-push. Force-push solo only with `--force-with-lease`. Read both sides' commit messages, preserve both behaviors and rerun touched-file checks. For opposite behaviors, stay unmerged, link both tickets and ask this ticket's planner or, if unavailable, a fresh read-only T1 subagent. The owner's latest decision wins. Ask the owner only if undecided and the choice would drop approved behavior. Record the choice and reason on both tickets.
   Name shared records (decisions, migrations) after tickets. Assign required sequential numbers on the final premerge push.
5. **Merge or hand off.** Before ready, merge or handoff, require a `verify:` line per closed ticket under `## sheepstack`. Run `verify` or post its held report. Before merging, bump the patch in every versioned `plugin.json`. Run `review` on changed diffs and, before self-merge, every new head. If step 4 or review fixes changed driven code or user-visible behavior, drive affected parts again on final code. Update the `verify:` reports with the head commit and what reran or why nothing did. For conflicting finished PRs, merge the lead's pick or oldest green first. Others update once afterward.

   Self-merge only if `verify` passed, CI is green with at least one check and another vendor's review passed, all on the commit being merged. `verify: skipped` and same-vendor reviews never count. On failure, follow `verify` step 5 or `review` step 6's ending. If any condition is impossible, hand off. Mark ready last before merge or handoff (`gh pr ready <n>`, harness REST route if GraphQL refused). Handoff requires step 6's block.

6. **Squash message.** Write a `type(scope): subject` covering the PR, short lines by area (one per batch ticket), `Closes` lines and all branch commits' `Co-Authored-By` trailers. For owner merges, end the PR body with a pasteable code block under `## Squash message`. Rewrite the PR title and block whenever scope changes.
7. **Merge.** For self-merges or owner-directed merges, start one fresh T3 subagent (`dispatch` table) on `merge` with the PR number, reviewed commit and step 6's message in a scratch file. Claude Code's ship guard rejects other agent tiers. A script may instead run `merge` steps 1–4. If it reports the default branch still red, file and start the ticket its step 3 names.

If another ticket must land first, follow `pause`.

Reply with the PR link, merge or handoff and why, **Needs your call** count, tickets closed, conflicts and resolutions, and what `prune` removed or held back.
