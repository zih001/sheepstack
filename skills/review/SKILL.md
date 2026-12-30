---
name: review
description: "Use on every PR or diff before it goes to the owner, and when asked to review a change. Runs ponytail-review, checks the work followed its playbook, adds unslop, trim-prose or thermos by what changed, and ends with a receipt of the skills that really ran."
---

# review

Budget: read `../budget/SKILL.md` before pack files. Its limits win.

1. Run ponytail-review on the diff (`/ponytail:ponytail-review` in Claude Code, `$ponytail:ponytail-review` in Codex).
2. Compare changed files (`gh api --paginate 'repos/{owner}/{repo}/pulls/<n>/files?per_page=100' --jq '.[].filename'` or `git diff --name-only <base>...HEAD`) against `pre-sign`'s risky paths (project `AGENTS.md` section `Risky paths` or default).
3. On matches end with "Touches <paths>. Worth a thermos pass (`/thermos:thermos` in Claude Code, `$thermos:thermos` in Codex) if you want one." Run thermos only if the owner typed `/sheepstack:review` or requested thermos. Then follow its `SKILL.md` via `pack-lookup`.
4. **Neutrality scan (warn only).** Where `AGENTS.md` requires project neutrality, list additions (`git diff <base>...HEAD -U0 | grep '^+'`) naming products, app repos, app paths/ports or ticket numbers with `file:line`.
5. **Prose (once per PR).** For changed agent prose (`**/SKILL.md`, `AGENTS.md`, `CLAUDE.md`, `.cursor/rules/**`, `**/playbooks/*.md`, specs linked from project `AGENTS.md` or `CLAUDE.md`) or added code comments, run `trim-prose` (`/sheepstack:trim-prose`, Codex `$sheepstack:trim-prose`) on those files in report mode. Add findings to step 1. Skip the prose pass on cross-vendor retries.

5a. **Look (once per PR).** For visual changes (styles, components, templates, images), add `ui-design` step 3 findings per changed screen to step 1.

   **Reuse.** Check covered additions against the PR's `reuse-first` table. One-offs and unenforced new entries are must-fixes.

5b. **Did it follow?** Run `follow-check`. End your reply with its receipt.

5c. **No-test reason.** If the PR body has a `no-test:` line, give a reviewer other than the author only the issue, diff and reason. Ask “Could a test that fails without this change reasonably be written? If so, name it.” Follow step 6's vendor and command rules if available here. Otherwise use a fresh read-only subagent. A named test is a must-fix. Write it and remove the line. Otherwise add `no-test review: <its link>` to the PR body.

6. **Cross-vendor review (every PR).** `dispatch` workers skip this step; the lead runs it once they ship. Reviewers see the final diff in fresh context. Choose the first available vendor (Codex, Claude, Gemini) set up here with usage left that neither built nor fixed this PR. Each fixer adds a build `Model:` line to the PR body. Builders are every vendor on those lines or, without lines, the diff's author. Opening the PR doesn't count. Never move work to reach a reviewer. If none qualify, a fresh same-vendor reviewer runs step 1. That cannot authorize self-merge.

   For 5c and 6 the lead posts every answer as a PR comment. Run all reviewer commands under `budget`'s `edit-only.js watch`.
   - **Codex.** Where signed in, run `codex exec --json -C <checkout at the PR head> -s read-only -o <verdict file>` for both steps. For step 6 request step 1 against the default branch without edits. Use cloud review only if Codex can't run here. If there's no 👀 on the PR or after a fix push, comment exactly `@codex review` (extras start tasks). Never write `@codex` elsewhere, even quoted. Say “Codex”. Ignore “create an environment”. With no review in 15 minutes, take the next reviewer.
   - **Claude.** A fresh session separate from the lead runs step 1. As a command, add `--output-format stream-json --verbose`.
   - **Gemini.** Where `agy` is signed in, follow `dispatch`'s Gemini step in a PR-branch clone at T1. Request step 1 against the default branch without edits.

   For user-visible changes the PR must say what was driven on final code and confirm comparison against each approved picture linked from the issue or parent. Omissions are must-fixes. Collect all must-fixes. Fix your own session's work. For a worker's build, comment the must-fix on the PR, set the ticket's build `Model:` to `T1 <the builder's vendor>` and rerun `dispatch` naming the PR branch so the worker fixes it there. Drive again what the fixes changed, push once and ask again, at most twice, from a vendor that didn't write the fix. Run `verify` step 3's **Timing** pass meanwhile. Without fixes, run it now unless done on this code.

   Answer taste calls in one line on their thread. List disputed must-fixes atop the PR body under **Needs your call**, both sides per line. To pass, every review finds no must-fix and the list is empty. Otherwise explain on the PR and return to the planner per `verify` step 5. Involve the owner only if the planner can't settle it or the answer changes what they approved. Post the verdict on the PR naming the reviewer's vendor and the reviewed commit.

Report ponytail-review findings unchanged. Fix must-fixes. `ship-pr` step 5 marks ready. Add no gates or rounds.
