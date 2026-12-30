---
name: pre-sign
description: "Use before signing, tagging or shipping a release. Lists every PR merged since the last release tag, risky paths first, with diff links. A reading list, not a gate."
---

# pre-sign

1. `git fetch origin main --tags`, then find the last release tag: `git describe --tags --abbrev=0 --match 'v*' --exclude '*-rc*' origin/main` (adjust the pattern if the project's `AGENTS.md` names another one).
2. List the PRs merged since then: `git log <tag>..origin/main --first-parent --format='%h %s'`, and take the first `#<n>` in each subject, which covers squash (`subject (#123)`) and merge commits (`Merge pull request #123`).
3. Read the project's risky paths from the `Risky paths` section of its `AGENTS.md`. If it has none, use: migrations, auth, deploy and infra, and anything the `AGENTS.md` calls a boundary or hard rule.
4. For each PR, `gh api --paginate 'repos/{owner}/{repo}/pulls/<n>/files?per_page=100' --jq '.[].filename'` and mark it risky if any file matches.
5. Reply with two lists, risky first. Each line: PR link, title, the risky paths it touched, and the diff link (`https://github.com/{owner}/{repo}/pull/<n>/files`). If `verify/manifest.md` (or the path the `Verify` section of `AGENTS.md` gives) has a `before a release` row under Coverage, repeat it after the lists as still to do.

Don't block, approve or sign anything. The risky-path list here is the same one `review` uses. The person signing reads the list and decides.
