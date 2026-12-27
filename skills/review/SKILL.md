---
name: review
description: "Use on every PR or diff before it goes to the owner, and when asked to review a change. Runs ponytail-review, checks the work followed its playbook, adds unslop, trim-prose or thermos by what changed, and ends with a receipt of the skills that really ran."
---

# review

Budget: before following any pack file, read sheepstack's `budget` skill (`../budget/SKILL.md` from this skill). Its limits win over the pack's.

1. Run ponytail's `ponytail-review` skill on the diff: `/ponytail:ponytail-review` in Claude Code, `$ponytail:ponytail-review` in Codex.
2. Get the changed files (`gh api --paginate 'repos/{owner}/{repo}/pulls/<n>/files?per_page=100' --jq '.[].filename'`, or `git diff --name-only <base>...HEAD`). Check them against the risky paths that `pre-sign` uses: the `Risky paths` section of the project's `AGENTS.md`, or its default.
3. On a match, end with: "Touches <paths>. Worth a thermos pass (`/thermos:thermos` in Claude Code, `$thermos:thermos` in Codex) if you want one." Don't run thermos unless the owner typed `/sheepstack:review` or asked for thermos: then open its `SKILL.md` with `pack-lookup` and follow it.

4. **Neutrality scan (warn only).** If the repo's `AGENTS.md` says it must stay project-neutral (sheepstack does), read the added lines of the diff (`git diff <base>...HEAD -U0 | grep '^+'`) and list any that name a product, an app repo, an app path or port, or a ticket number. Give `file:line`.

5. **Prose (once per PR).** If the diff touches agent-facing prose (`**/SKILL.md`, `AGENTS.md`, `CLAUDE.md`, `.cursor/rules/**`, `**/playbooks/*.md`, or a spec doc that the project's `AGENTS.md` or `CLAUDE.md` links to) or adds code comments, run sheepstack's `trim-prose` (`/sheepstack:trim-prose`, Codex `$sheepstack:trim-prose`) on those files in report mode, and add its findings to step 1's. Skip it on cross-vendor retries.

5a. **Look (once per PR).** If the diff changes how a screen looks (styles, components, templates, images), run `ui-design` step 3 on each changed screen and add its findings to step 1's.

   **Reuse.** If the diff adds anything `reuse-first` covers, check it against the PR's `reuse-first` table. A one-off, or a new entry nothing enforces, is a must-fix.

5b. **Did it follow?** Run `follow-check`. Put its receipt at the end of your reply.

5c. **No-test reason.** If the PR body has a `no-test:` line, a reviewer who isn't the author gets only the issue, the diff and the reason, and answers: "Could a test that fails without this change reasonably be written? If so, name it." Use a vendor step 6 allows, if one runs here (`codex exec -s read-only -o <verdict file>` when that is Codex), else a fresh subagent with read-only tools. A named test is a must-fix: write it and drop the line. Otherwise post the verdict on the PR and add `no-test review: <its link>` to the body.

5d. **Tier picks.** If `verify`'s comment has check lines (`T2 | <check> | <mistake>`), a reviewer picked as in 5c, at T1, gets the issue, the diff and the lines, and answers for each: "Could that tier pass this check with that mistake in it, or does the line miss a likelier mistake? Does the issue or its parent link an approved picture that no line compares?" On a yes, run that check again one tier up (a missing one: run it), and add the result to the comment.

6. **Cross-vendor review (every PR).** A vendor never reviews its own work. The builder is every vendor on the PR body's build `Model:` lines, not the lead that opened the PR; with none, the vendor of the session that wrote the diff. The reviewers are the other vendors set up where the work runs: a Claude build goes to Codex or Gemini, a Codex build to Claude or Gemini, a Gemini build to Claude. If none can be reached, a fresh same-vendor reviewer runs step 1. Never move the work elsewhere to reach a reviewer. Reviewers see the final diff with fresh context.
   - **Codex** (Claude builds only): if it hasn't started a review (no 👀 on the PR), or after a fix push, comment exactly `@codex review` (extra text starts a task). Write `@codex` nowhere else, quotes included: write "Codex". Its "create an environment" reply is a non-event. With no review in 15 minutes, run `codex review --base <default branch> > <scratch file>` if Codex is logged in here.
   - **Gemini** (Claude or Codex builds): where `agy` is signed in, start it as `dispatch`'s Gemini step does, in a clone of the PR branch, on the T1 Gemini model, with a kickoff to review the diff against the default branch with step 1's skill and edit nothing.
   - **Claude** (Codex or Gemini builds): a fresh Claude session, not the lead, runs step 1.
   A worker that `dispatch` started skips this step; the lead runs it once it has shipped the diff. Post each review on the PR. On a change a user sees, a PR that doesn't say what was driven on the final code is a must-fix. Collect every reviewer's must-fixes, fix them, drive again what they changed, push once, and ask again, at most twice, from a vendor that didn't write the fix; run `verify` step 3's **Timing** pass meanwhile. Answer a taste call in one line on its thread. A must-fix you disagree with goes in a **Needs your call** list at the top of the PR body, one line with both sides. On a must-fix in a worker's build, comment it on the PR, set the ticket's `Model:` build to `T1 Claude` and run `dispatch` again, naming that PR's branch so the Claude worker fixes it there.
   With no must-fix, run that pass now, unless it already ran on this code. It passes when every review finds no must-fix and **Needs your call** is empty. Otherwise, hand the PR to the owner and say why. Comment the verdict on the PR.

Report ponytail-review's findings as they are, fix the must-fix ones; `ship-pr` step 5 marks the PR ready. Add no gate and no review round of your own.
