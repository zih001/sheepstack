---
name: repo-size
description: "Use to check how big a git repo is getting and what made it grow, on request or from its weekly scheduled task. Measures size and growth since the last run, lists the 10 largest new files with binaries flagged, and rewrites one pinned report issue. Never blocks, opens PRs or deletes."
---

# repo-size

One job: measure the repo and say what grew it. Run in the repo's checkout, a shallow one is fine. It touches only its one report issue and one label: no commits, PRs, deletes or history rewrites, and it gates nothing. The owner decides what to do about a flag.

1. **Find the report.** `gh issue list --state open --search 'in:title "Repo size report"' --json number,title,body`, keeping only issues titled exactly `Repo size report` whose body has a `repo-size:` line or says `First run pending.` If there is none, create it (`gh issue create --title "Repo size report" --body "First run pending."`) and pin it (`gh issue pin <n>`; if pinning fails, say so and go on). If there are several, keep the oldest and close the rest as duplicates. There is only ever one.
2. **Measure.** Run `size.py`, next to this `SKILL.md`, with the report's `repo-size:` marker line and the host's size:
   `python3 <this folder>/size.py --last "<marker line, or empty>" --history-kb "$(gh api repos/{owner}/{repo} --jq .size)" > <scratch file>`
   Its flag limits are constants at the top of `size.py`. The script reads no model and fetches only the last run's commit if the clone lacks it.
3. **Rewrite the issue.** `gh issue edit <n> --body-file <scratch file>`. Replace the whole body, keep the marker as its first line, and never comment, so the report stays one page however many runs there are.
4. **Flag, don't act.** If "Needs the owner" lists anything, add the repo's `needs-` owner label, if it has one. Remove that label when a later run lists nothing. Each flag already names a fix (a release asset, LFS, untracking a generated file). Leave the fix to the owner or a ticket.

Reply in one line: the size now, the growth since the last run, the number of flags, and the issue link.

## What grows a repo

Binaries, recorded fixtures, data dumps, generated files and lockfile churn. A few hundred KB of tests and text manifests is not the problem. Evidence (screenshots, logs, videos) goes in a PR or issue comment, never in git, as `verify` step 3 says.

A weekly scheduled task runs this skill. Its prompt is in sheepstack's `schedules.md`.
