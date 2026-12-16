---
name: ship-pr
description: "Use when a worker starts a ticket, when a branch conflicts with main, or when a PR is ready to merge or hand to the owner. One worktree per ticket, one squashed PR per batch, small fixes merge themselves after an independent review. Starts with `prune`."
---

# ship-pr

Budget: before following any pack file, read sheepstack's `budget` skill (`../budget/SKILL.md` from this skill). Its limits win over the pack's.

A **small fix** merges itself after step 5. Everything else goes to the owner, who reviews and merges it. A PR is a small fix only when all of these hold; when in doubt, it isn't:
- a fix, doc or chore for one ticket, not a feature
- one area, at most about 100 changed lines outside tests and 5 files
- no risky path (the project's `AGENTS.md`, as `pre-sign` reads it), no new dependency, and no change to a schema, a public interface, config or CI

Name people in the PR title, body, comments and squash message as `ticket`'s **Names** line says.

1. **Sweep first.** Run sheepstack's `prune` (`/sheepstack:prune`, Codex `$sheepstack:prune`).
2. **One worktree per ticket.** Take the harness's own when it has one: `claude --worktree <ticket>` or subagent `isolation: worktree` in Claude Code, the Worktree mode in the Codex app. A cloud session or a `dispatch` clone is already its own checkout, and a worker already in its ticket's worktree keeps it, so skip this step there. Otherwise run `git worktree add ../<repo>.wt/<branch> -b <branch> origin/<default branch>`, outside the repo so nothing in it is git-tracked. Name the branch after the ticket.
3. **Find the batch.** A small fix, a plan child (`deep-plan`), or an unblocked ticket (`dispatch`) skips this step and opens its own PR. Every PR opens as a draft, with the kickoff's build `Model:` line in its `## sheepstack` section. Otherwise the batch branch is the one the lead named in your kickoff. With none named, it is the open PR that touches the same area. If that PR is open, join it: merge your branch into the batch branch, push, and add your `Closes <issue>`, summary, `Model:` and `verify:` lines to its body. If none is open, open the batch PR from your branch. A batch PR follows pstack's `playbooks/opening-a-pr.md` (with a line per ticket), but the owner's one-PR-per-batch rule wins over the playbook's "keep unrelated work out". Start a new batch when the open one is past about 400 changed lines or 5 tickets.
4. **Resolve conflicts on your own branch.** `git fetch` and `git merge origin/<default branch>` into the branch. Merge, don't rebase, once anyone else has pushed to it. Force-push only a branch only you have pushed, with `--force-with-lease`. For each conflict, read both sides' commit messages, keep both behaviors, then rerun the checks for the touched files. If the two sides want opposite behavior, keep the branch unmerged and ask the owner which wins, one line per option.
5. **Merge or hand off.** The PR body's `## sheepstack` section needs `verify`'s `verify:` line for each ticket it closes: run `verify` if it hasn't run, or post its held report if it ran before the PR. Never mark ready, merge or hand off without it. If the repo ships a plugin (a `plugin.json` with a `version`), bump its patch version in every `plugin.json` before the merge, because installed plugins update only when it changes. Run `review` on the diff if it changed since the last review, and rerun `verify` if step 4 changed code it drove. For a small fix, once `verify` has passed, CI is green and `review`'s cross-vendor step has passed, squash-merge with a written message (below), then confirm `gh pr view <n> --json state,mergedAt` shows it merged, not just queued, before you report it. If any of them didn't pass, hand the PR to the owner instead and say why. Mark it ready last, before the merge or hand-off (`gh pr ready <n>`, or your harness's REST route where GraphQL is refused). Never hand off without step 6's `## Squash message` block.
6. **Squash message.** Write a `type(scope): subject` title naming what the whole PR does, then a body of a few short lines grouped by area (one per ticket in a batch), then the `Closes` lines and every `Co-Authored-By` trailer from the branch's commits. When you merge, pass it: `gh pr merge <n> --squash --subject "<title>" --body-file <scratch file>`. When the owner merges, put it at the end of the PR body under `## Squash message`, in a code block they can paste. Whenever the PR's scope changes, rewrite both the PR title and that block.

Reply with the PR link, whether you merged it or handed it off and why, how many **Needs your call** items it holds, the tickets it closes, any conflict you resolved and how, and what `prune` removed or held back.
