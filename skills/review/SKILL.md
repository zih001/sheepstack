---
name: review
description: "Use on every PR or diff before it goes to the owner, and when asked to review a change. Runs ponytail-review, checks the work followed its playbook, adds unslop, trim-prose or thermos by what changed, and ends with a receipt of the skills that really ran."
---

# review

Budget: read `../budget/SKILL.md` before pack files. Its limits win.

1. Run ponytail-review on the diff (`/ponytail:ponytail-review` in Claude Code, `$ponytail:ponytail-review` in Codex).
2. Compare changed files (`gh api --paginate 'repos/{owner}/{repo}/pulls/<n>/files?per_page=100' --jq '.[].filename'` or `git diff --name-only <base>...HEAD`) against `pre-sign`'s risky paths (project `AGENTS.md` section `Risky paths` or default).
3. On matches end with "Touches <paths>. Worth a thermos pass (`/thermos:thermos` in Claude Code, `$thermos:thermos` in Codex) if you want one." Run thermos only if the owner typed `/sheepstack:review` or requested thermos. Then follow it via `pack-lookup`.
4. **Neutrality scan (warn only).** Where `AGENTS.md` requires project neutrality, list additions (`git diff <base>...HEAD -U0 | grep '^+'`) naming products, app repos, app paths/ports or ticket numbers with `file:line`.
5. **Prose (once per PR).** For changed agent prose (`**/SKILL.md`, `AGENTS.md`, `CLAUDE.md`, `.cursor/rules/**`, `**/playbooks/*.md`, specs linked from project `AGENTS.md` or `CLAUDE.md`) or added code comments, run `trim-prose` (`/sheepstack:trim-prose`, Codex `$sheepstack:trim-prose`) on those files in report mode. Add findings to step 1.

5a. **Look (once per PR).** For visual changes (styles, components, templates, images), add `ui-design` step 3 findings per changed screen to step 1.

   **Reuse.** Check covered additions against the PR's `reuse-first` table. One-offs and unenforced new entries are must-fixes.

5b. **Did it follow?** Run `follow-check`. End your reply with its receipt.

5c. **No-test reason.** If the PR body has a `no-test:` line, give a reviewer other than the author only the issue, diff and reason. Ask “Could a test that fails without this change reasonably be written? If so, name it.” Follow step 6's vendor and command rules if available here. Otherwise use a fresh read-only subagent. A named test is a must-fix. Write it and remove the line. Otherwise add `no-test review: <its link>` to the PR body.

6. **Cross-vendor review (every PR).** `dispatch` workers skip this step; the lead runs it once they ship. Reviewers see the final diff in fresh context. **Default reviewer:** built by Claude or Gemini: T1 Codex; built by Codex: T2 Claude. One the ticket names wins. If it built or fixed this PR, is out of usage or isn't set up here, take the other, same tier, if that did neither. Gemini only when named. Each fixer adds a build `Model:` line to the PR body. Builders are the diff's author and every vendor on those lines. Opening the PR doesn't count. Never move work to reach a reviewer. If none qualify, the owner merges.

   The lead posts 5c and 6 answers as PR comments naming vendor and commit. Run reviewer commands under `budget`'s `edit-only.js watch`.
   - **Codex.** Once per commit, comment exactly `@codex review` then the ticket's `Done when`. Never write `@codex` elsewhere, even quoted. Only a newer answer counts: its summary comment hides commit and `has_any_findings`; “Completed” is no pass. Findings are must-fixes no local review overrules; it won't repeat them. If it fails, refuses (“create an environment”) or takes 15 minutes, and for 5c, run `codex exec --json -m <model> --effort <effort> -C <checkout at the PR head> -s read-only -o <verdict file>` once, watched with `--tokens 300000 --commands 15`. Have it run step 1 on the diff alone. A stopped review is no pass.
   - **Claude.** A fresh session on its `dispatch` cell, never the lead, runs step 1. As a command, add `--output-format stream-json --verbose`.
   - **Gemini.** Where `agy` is signed in, follow step 1 of `dispatch` step 8's Gemini worker in a PR-branch clone. End its kickoff with “Run step 1 against the default branch, edit nothing” in place of the edit ending.

   Once the Timing pass below has run, a user-visible change's PR must say what was driven on final code and confirm comparison with each approved picture linked from the issue or parent; omissions are must-fixes. Collect all must-fixes. Fix your own session's work. For a worker's build, comment the must-fix on the PR and rerun `dispatch` with the same model, naming the PR branch. Push once and ask again, within `budget`'s fix rounds, a workflow's included. Run `verify` step 3's **Timing** pass meanwhile. Without fixes, run it now unless done.

   Answer taste calls in one line on their thread. List disputed must-fixes atop the PR body under **Needs your call**, both sides per line. To pass, every review finds no must-fix and the list is empty. Otherwise explain on the PR and return to the planner per `verify` step 5. Involve the owner only if the planner can't settle it or the answer changes what they approved.

Report ponytail-review findings unchanged. `ship-pr` step 5 marks ready.
