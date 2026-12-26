---
name: merge
description: "A step of ship-pr, not an entry point. Merges one approved pull request at its reviewed commit, confirms it landed, cleans up, and lists the tickets it unblocked. Runs in a T3 subagent, so none of it fills the lead's context."
---

# merge

The lead gives you the PR number, the reviewed commit, the squash title and a file with the message body. You edit no code, and run one GitHub write per command. On a conflict, a red check or a refusal, stop and return its text; don't work around it.

1. Check that the PR's head is the reviewed commit and CI is green on it. Mark it ready (`gh pr ready <n>`, or your harness's REST route where GraphQL is refused).
2. `gh pr merge <n> --squash --match-head-commit <reviewed sha> --subject "<title>" --body-file <file>`. By REST: `gh api -X PUT repos/{owner}/{repo}/pulls/<n>/merge -f merge_method=squash -f sha=<reviewed sha> -f commit_title="<title>" -F commit_message=@<file>`.
3. Confirm it merged, not just queued: `gh api repos/{owner}/{repo}/pulls/<n> --jq '{merged, merge_commit_sha}'`.
4. For each ticket the PR closed, list what it was blocking: `gh api repos/{owner}/{repo}/issues/<ticket>/dependencies/blocking --jq '.[] | select(.state == "open") | .number'`. Keep those with no open blocker left: `gh api repos/{owner}/{repo}/issues/<n> --jq .issue_dependencies_summary.blocked_by` is 0.
5. Run sheepstack's `prune` (`/sheepstack:prune`, Codex `$sheepstack:prune`).

After `prune`, reply in five lines or fewer: the merge commit, the freed tickets, and anything `prune` held back.
