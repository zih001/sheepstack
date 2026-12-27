---
name: ship-pr
description: "Use when a worker starts a ticket, when a branch conflicts with main, or when a PR is ready to merge or hand to the owner. One worktree per ticket, one squashed PR per batch, small fixes merge themselves after an independent review. Starts with `prune`."
---

# ship-pr

Budget: before following any pack file, read sheepstack's `budget` skill (`../budget/SKILL.md` from this skill). Its limits win over the pack's.

A **small fix** merges itself after step 5. Everything else goes to the owner, who reviews and merges it. A PR is a small fix only when all of these hold; when in doubt, it isn't:
- fixes, docs or chores for one ticket or one `follow-ups` group, not a feature
- one area, at most about 100 changed lines outside tests and 5 files
- no risky path (the project's `AGENTS.md`, as `pre-sign` reads it), no new dependency, and no change to a schema, a public interface, config or CI

Name people in the PR title, body, comments and squash message as `ticket`'s **Names** line says.

1. **Sweep first.** Run sheepstack's `prune` (`/sheepstack:prune`, Codex `$sheepstack:prune`).
2. **One worktree per ticket or group.** Take the harness's own when it has one: `claude --worktree <ticket>` or subagent `isolation: worktree` in Claude Code, the Worktree mode in the Codex app. Skip this step in a cloud session, a `dispatch` clone or the ticket's own worktree. Otherwise run `git worktree add ../<repo>.wt/<branch> -b <branch> origin/<default branch>`, outside the repo so nothing in it is git-tracked. Name the branch after the ticket.
3. **Find the batch.** A small fix, a `follow-ups` group, a plan child (`deep-plan`) or an unblocked ticket skips this step and opens its own PR. Every PR opens as a draft, with the kickoff's build `Model:` line in its `## sheepstack` section. Otherwise the batch branch is the one the lead named in your kickoff. With none named, it is the open PR that touches the same area. If that PR is open, join it: merge your branch into the batch branch, push, and add your `Closes <issue>`, summary, `Model:` and `verify:` lines to its body. If none is open, open the batch PR from your branch. A batch PR follows pstack's `playbooks/opening-a-pr.md` (with a line per ticket), but the owner's one-PR-per-batch rule wins over the playbook's "keep unrelated work out". Start a new batch when the open one is past about 400 changed lines or 5 tickets.
4. **Update only when needed.** Leave a branch that is only behind as it is. `git fetch` and merge `origin/<default branch>` into it only when:
   - they conflict, or the diff or a check needs something that landed
   - the repo's branch rules or CI setup require an up-to-date branch (`gh api repos/{owner}/{repo}/pulls/<n> --jq .mergeable_state` says `behind`; `dirty` is a conflict)
   - CI doesn't test the PR merged with the default branch. GitHub's `pull_request` runs do by default, `push` runs don't. Then update once, just before the merge or hand-off.

   Merge, don't rebase, once anyone else has pushed to it. Force-push only a branch only you have pushed, with `--force-with-lease`. For each conflict, read both sides' commit messages, keep both behaviors, then rerun the checks for the touched files. If the two sides want opposite behavior, keep the branch unmerged and ask this ticket's planner which wins (none, or gone: a fresh T1 subagent with read-only tools), linking both tickets. The owner's latest decision wins. Ask the owner only when none of their decisions settles it and the pick would drop something they approved. Write the pick and the reason on both tickets.
   Name a shared record (a decision, a migration) after the ticket, not "the next free number"; a repo that must count takes the number in the last push before the merge.
5. **Merge or hand off.** The PR body's `## sheepstack` section needs `verify`'s `verify:` line for each ticket it closes: run `verify` if it hasn't run, or post its held report if it ran before the PR. Never mark ready, merge or hand off without it. If the repo ships a plugin (a `plugin.json` with a `version`), bump its patch version in every `plugin.json` before the merge, because installed plugins update only when it changes. Run `review` on the diff if it changed since the last review. If step 4 or a review fix changed code `verify` drove, or what a user sees or does, drive that part again on the final code; the PR body says what you drove again, or why nothing needed it. When finished PRs conflict with each other, merge one first (the lead names the order, else oldest green first); the others update once, after it. For a small fix, once `verify` has passed, CI is green and `review`'s cross-vendor step has passed, do step 7. If any of them didn't pass, don't merge: follow `verify` step 5, or the end of `review` step 6 for a review. Mark it ready last, before the merge or hand-off (`gh pr ready <n>`, or your harness's REST route where GraphQL is refused). Never hand off without step 6's `## Squash message` block.
6. **Squash message.** Write a `type(scope): subject` title naming what the whole PR does, then a body of a few short lines grouped by area (one per ticket in a batch), then the `Closes` lines and every `Co-Authored-By` trailer from the branch's commits. When the owner merges, put it at the end of the PR body under `## Squash message`, in a code block they can paste. Whenever the PR's scope changes, rewrite both the PR title and that block.
7. **Merge.** For a small fix, or a PR the owner told you to merge, start one fresh T3 subagent (`dispatch`'s table) on sheepstack's `merge` with the PR number, the reviewed commit and step 6's message in a scratch file. In Claude Code the ship guard hook refuses a merge on any other tier.

When the ticket can't go on until another ticket lands, follow `pause`.

Reply with the PR link, whether you merged it or handed it off and why, how many **Needs your call** items it holds, the tickets it closes, any conflict you resolved and how, and what `prune` removed or held back.
