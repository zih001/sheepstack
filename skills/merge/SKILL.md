---
name: merge
description: "A step of ship-pr, not an entry point. Merges one approved pull request at its reviewed commit, confirms it landed, cleans up, and lists the tickets it unblocked. Runs in a T3 subagent, so none of it fills the lead's context."
---

# merge

The lead gives one fresh T3 subagent the PR number, the reviewed commit, the squash title, a file with the message body, and whether the owner asked for this very merge. Edit no code and run one GitHub write per command. On a conflict, a refusal or a condition that doesn't hold, stop and return its text. Don't work around it.

1. Merge only when all of this holds, checked right before the merge:
   - **head**: the PR's newest commit is the reviewed one.
   - **verify**: it passed on that commit. `verify: skipped` counts only when every changed file, version bump aside, is docs no agent follows.
   - **ci**: green on that commit, with at least one check.
   - **review**: a posted PASS on that commit, by a vendor that neither built nor fixed the PR.
   - **main**: the default branch's newest commit has finished its checks and none failed. Wait while they run, and for 2 minutes when a new commit shows none yet. When red, only the PR for step 3's ticket may merge.

   Only when the owner asked for this very PR to be merged (a `Merge rule` is not that) may **verify** be skipped, with the reason on its `verify:` line, or **review** be missing. A failed one still blocks. Mark the PR ready if needed (`gh pr ready <n>`, or your harness's REST route where GraphQL is refused).
2. `gh pr merge <n> --squash --match-head-commit <reviewed sha> --subject "<title>" --body-file <file>`. By REST: `gh api -X PUT repos/{owner}/{repo}/pulls/<n>/merge -f merge_method=squash -f sha=<reviewed sha> -f commit_title="<title>" -F commit_message=@<file>`.
3. Confirm it merged, not just queued: `gh api repos/{owner}/{repo}/pulls/<n> --jq '{merged, merge_commit_sha}'`.

   After the merge, check the newest default-branch commit again. Wait for checks to finish, following the newest commit. If checks are red, rerun the failed jobs once. If they stay red, report the failed job to the lead. The lead files one full ticket with `ticket` titled `main is red: <job>` to fix or revert the change and starts it. Reuse that ticket until the branch is green, reopening it if closed.
4. For each ticket the PR closed, list what it was blocking: `gh api repos/{owner}/{repo}/issues/<ticket>/dependencies/blocking --jq '.[] | select(.state == "open") | .number'`. Keep those with no open blocker left: `gh api repos/{owner}/{repo}/issues/<n> --jq .issue_dependencies_summary.blocked_by` is 0.
5. Run sheepstack's `prune` (`/sheepstack:prune`, Codex `$sheepstack:prune`).

Reply in five lines or fewer with the merge commit, whether the default branch is green, the freed tickets and anything `prune` held back.
