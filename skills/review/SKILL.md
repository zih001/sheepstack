---
name: review
description: "Use on every PR or diff before it goes to the owner, and when asked to review a change. Runs ponytail-review, checks the work followed its playbook, adds unslop, trim-prose or thermos by what changed, and ends with a receipt of the skills that really ran."
---

# review

Budget: before following any pack file, read sheepstack's `budget` skill (`../budget/SKILL.md` from this skill). Its limits win over the pack's.

1. Run ponytail's `ponytail-review` skill on the diff: `/ponytail:ponytail-review` in Claude Code, `$ponytail:ponytail-review` in Codex.
2. Get the changed files (`gh api --paginate 'repos/{owner}/{repo}/pulls/<n>/files?per_page=100' --jq '.[].filename'`, or `git diff --name-only <base>...HEAD`). Check them against the risky paths that `pre-sign` uses: the `Risky paths` section of the project's `AGENTS.md`, or its default.
3. If any file matches, add one line at the end: "Touches <paths>. Worth a thermos pass (`/thermos:thermos` in Claude Code, `$thermos:thermos` in Codex) if you want one." Don't run thermos unless the owner typed `/sheepstack:review` or asked for thermos: then that is the request, so open its `SKILL.md` with `pack-lookup` and follow it.

4. **Neutrality scan (warn only).** If the repo's `AGENTS.md` says it must stay project-neutral (sheepstack does), read the added lines of the diff (`git diff <base>...HEAD -U0 | grep '^+'`) and list any that name a product, an app repo, an app path or port, or a ticket number. Report them as warnings, with `file:line`. Don't block.

5. **Prose (once per PR).** If the diff touches agent-facing prose (`**/SKILL.md`, `AGENTS.md`, `CLAUDE.md`, `.cursor/rules/**`, `**/playbooks/*.md`, or a spec doc that the project's `AGENTS.md` or `CLAUDE.md` links to), run sheepstack's `trim-prose` (`/sheepstack:trim-prose`, Codex `$sheepstack:trim-prose`) on those files in report mode, and list its findings with ponytail-review's. Skip it on cross-vendor retries.

5a. **Look (once per PR).** If the diff changes how a screen looks (styles, components, templates, images), run `ui-design` step 3 on each changed screen and list its findings with ponytail-review's.

5b. **Did it follow?** Run `follow-check`. Put its receipt at the end of your reply.

5c. **No-test reason.** If the PR body has a `no-test:` line, someone other than the author judges it, cross-vendor when the other vendor is reachable from here: for a Claude-written PR, `codex exec -s read-only -o <verdict file>` only if Codex is logged in on this machine; for a Codex-written PR, step 6's Claude reviewer. Otherwise a fresh subagent with read-only tools on the same vendor. Never hand this to another machine. Give it only the issue, the diff and the reason, and ask: "Could a test that fails without this change reasonably be written? If so, name it." A named test is a must-fix: write it and drop the `no-test:` line. Otherwise post the verdict on the PR and add `no-test review: <its link>` to the body. The ship guard won't let the PR go ready without it.

6. **Cross-vendor review (every PR).** The other vendor's model reviews the final diff with fresh context. On a change a user sees, you also run `verify`.
   - **Claude-written:** If Codex hasn't started a review (no 👀 on the PR), or after a fix push, comment exactly `@codex review` with no other text (extra text also starts a task). That comment is the only place to write `@codex`: the bot answers any comment containing it, quotes included, so everywhere else (issue comments, notes, PR bodies) write "Codex". Its "create an environment" reply is a non-event. If no review arrives within 15 minutes, run `codex review --base <default branch> > <scratch file>` if Codex is logged in on this machine, else have a fresh subagent with read-only tools review the diff with step 1. Never hand it to another machine. Post its findings on the PR. Fix each must-fix and ask again, at most twice. A taste call isn't must-fix: answer it in one line on its thread. A must-fix you disagree with goes in a **Needs your call** list at the top of the PR body, one line with both sides; leave the list out when empty.
   - **Codex-written:** the Codex worker skips this step. Once the lead has shipped its diff (`dispatch`'s Codex step), it has a fresh Claude session review it with step 1. If it passes, merge or hand off per `ship-pr` step 5. On a must-fix, comment the findings on the PR, set the ticket's `Model:` line to T1 and run `dispatch` again, naming that PR's branch in the kickoff so the Claude worker fixes it there instead of opening a new PR.
   It passes when a review finds no must-fix and **Needs your call** is empty. Otherwise, hand the PR to the owner and say why. Comment the verdict on the PR.

Report ponytail-review's findings as they are, fix the must-fix ones; `ship-pr` step 5 marks the PR ready. Add no gate and no review round of your own.
