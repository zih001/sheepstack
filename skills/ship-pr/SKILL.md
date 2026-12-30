---
name: ship-pr
description: "Use when a worker starts a ticket, when a branch conflicts with main, or when a PR is ready to merge or hand to the owner. One worktree and one squashed PR per ticket or `follow-ups` group. The project's Merge rule decides what merges itself after an independent review; without one, the owner merges. Starts with `prune`."
---

# ship-pr

Budget: read `../budget/SKILL.md` before pack files. Its limits win.

A `Merge rule` section in the project's `AGENTS.md` or shared session instructions says what merges itself. It overrides any `Risky paths` line saying a change waits, never the conditions in `merge` step 1. Without it, the owner reviews and merges every PR.

Name people in the PR title, body, comments and squash message as `ticket`'s **Names** line says.

1. **Sweep first.** Run `prune` (`/sheepstack:prune`, Codex `$sheepstack:prune`).
2. **One worktree per ticket or group.** Skip this in cloud sessions, `dispatch` clones or the ticket's worktree. Use ticket names for branches. Prefer harness worktrees (`claude --worktree <ticket>`, subagent `isolation: worktree`, Codex app Worktree mode). Otherwise run `git worktree add ../<repo>.wt/<branch> -b <branch> origin/<default branch>`.
3. **One PR per ticket or group.** Open it as a draft, following pstack's `playbooks/opening-a-pr.md`, with a line and a `Closes <issue>` per ticket (a group overrides its “keep unrelated work out”), and the kickoff's build `Model:` line under `## sheepstack`.
4. **Update only when needed.** Leave a branch that is only behind as it is. `git fetch` and merge `origin/<default branch>` only for conflicts, landed changes the diff or checks need, or branch rules or CI requiring it (`gh api repos/{owner}/{repo}/pulls/<n> --jq .mergeable_state` says `behind`, or `dirty` on conflicts). If CI doesn't test the merged result (GitHub `push`, unlike default `pull_request`), update once just before merging or handing off.

   Once others push, never rebase or force-push. Force-push solo only with `--force-with-lease`. Read both sides' commit messages, preserve both behaviors and rerun touched-file checks. For opposite behaviors, stay unmerged, link both tickets and ask this ticket's planner or, if unavailable, a fresh read-only T1 subagent. The owner's latest decision wins. Ask the owner only if undecided and the choice would drop approved behavior. Record the choice and reason on both tickets.
   Name shared records (decisions, migrations) after tickets. Assign required sequential numbers on the final premerge push.
5. **Merge or hand off.** Before ready, merge or handoff, require a `verify:` line per closed ticket under `## sheepstack`. Run `verify` or post its held report. Before merging, bump the patch in every versioned `plugin.json`. Run `review` on changed diffs and, before self-merge, every new head. If step 4 or review fixes changed driven code or anything a user sees or does, drive those parts again on final code. Update the `verify:` reports with the head commit and what reran or why nothing did. For conflicting finished PRs, merge the lead's pick or oldest green first. Others update once afterward.

   Self-merge only when every condition in `merge` step 1 holds. On failure, follow `verify` step 5. If one is impossible, hand off. Mark ready last before merge or handoff (`gh pr ready <n>`, harness REST route if GraphQL refused).

6. **Squash message.** Write a `type(scope): subject` covering the PR, short lines by area (one per ticket), `Closes` lines and all branch commits' `Co-Authored-By` trailers. For owner merges, end the PR body with a pasteable code block under `## Squash message`. Rewrite the PR title and block whenever scope changes.
7. **Merge.** For self-merges or owner-directed merges, start one fresh T3 subagent (`dispatch` table) on `merge` with the PR number, reviewed commit, step 6's message in a scratch file and who ordered the merge. If it reports the default branch still red, file and start the ticket its step 3 names.

If another ticket must land first, follow `pause`.

Reply with the PR link, merge or handoff and why, **Needs your call** count, tickets closed, conflicts and resolutions, and what `prune` removed or held back.
