---
name: merge
description: "A step of ship-pr, not an entry point. Merges one approved pull request at its reviewed commit, confirms it landed, cleans up, and lists the tickets it unblocked. Runs in a T3 subagent, so none of it fills the lead's context. A script may run steps 1 through 4 instead."
---

# merge

The lead gives one fresh T3 subagent or a script the PR number, the reviewed commit, the squash title and a file with the message body. A script runs steps 1 through 4 without a tier. Edit no code and run one GitHub write per command. On a conflict, a refusal or a red check outside the exceptions below, stop and return its text. Don't work around it.

1. Check that the PR's head is the reviewed commit and CI is green on it. For a self-merge, confirm all three conditions on that commit. `verify` passed (`verify: skipped` counts only when the PR's file list on that commit, version bump aside, is all docs that no agent follows), CI has at least one check and the posted verdict records a passing review by a vendor that neither built nor fixed the PR. Mark it ready if needed (`gh pr ready <n>`, or your harness's REST route where GraphQL is refused).

   Immediately before merging, check the newest commit on the default branch. If checks are pending or running, wait and merge nothing until they finish. If they are red, only the PR built for step 3's ticket may merge in this repo until the branch is green. It still needs all the PR checks.
2. `gh pr merge <n> --squash --match-head-commit <reviewed sha> --subject "<title>" --body-file <file>`. By REST: `gh api -X PUT repos/{owner}/{repo}/pulls/<n>/merge -f merge_method=squash -f sha=<reviewed sha> -f commit_title="<title>" -F commit_message=@<file>`.
3. Confirm it merged, not just queued: `gh api repos/{owner}/{repo}/pulls/<n> --jq '{merged, merge_commit_sha}'`.

   After the merge, the agent or script checks the newest default-branch commit again. Wait for checks to finish, following the newest commit. If checks are red, rerun the failed jobs once. If they stay red, report the failed job to the lead. The lead files one full ticket with `ticket` titled `main is red: <job>` to fix or revert the change and starts it. Reuse that ticket until the branch is green, reopening it if closed.
4. For each ticket the PR closed, list what it was blocking: `gh api repos/{owner}/{repo}/issues/<ticket>/dependencies/blocking --jq '.[] | select(.state == "open") | .number'`. Keep those with no open blocker left: `gh api repos/{owner}/{repo}/issues/<n> --jq .issue_dependencies_summary.blocked_by` is 0.
5. Run sheepstack's `prune` (`/sheepstack:prune`, Codex `$sheepstack:prune`).

Reply in five lines or fewer with the merge commit, whether the default branch is green, the freed tickets and anything `prune` held back.
