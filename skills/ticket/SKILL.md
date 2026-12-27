---
name: ticket
description: "Use when writing, filing or sharpening an issue, ticket or spec, from a request, a bug report or a plan. One template: goal, done-when, verify or repro plan, plan and build tiers and vendors, labels. Updates an open duplicate instead of filing a new one."
---

# ticket

The issue body is the spec; skills read its lines by name. Read live:
- **Board:** the project linked to the repo, found with sheepstack's `board` (`/sheepstack:board`, Codex `$sheepstack:board`).
- **Labels:** `gh label list -L 200`. **Milestones:** `gh api 'repos/{owner}/{repo}/milestones'`.
- **Epic:** an open issue titled `Epic: ...` that the work belongs to.
- **Names:** on GitHub, name a person by their GitHub login; the owner's is `gh api user --jq .login`. Leave off the `@` unless you mean to ping them. A spec, plan or decision names no one: it says "the owner" and links the comment where they decided. Never a chat display name, "the user" or the agent's own name.

1. **Look first.** Search open issues for the same goal (`gh issue list --search "<words>" --state open`, or `gh api` search). If one exists, sharpen that body.
2. **Write the body:**
   ```
   Part of #<parent>, if it belongs under one.

   Goal: <one sentence: who gets what>
   Done when:
   - [ ] <an outcome someone can observe on the real surface, not a task>
   Check: <feature: the verify-skill entry to drive and the evidence to attach | bug: the report, surface, steps, expected vs actual, for `repro`>
   Reuse: <`reuse-first` table, if any>
   Plan: run deep-plan | bug: after root cause (filled in by the planner or `bugfix`)
   Planned with: <skills invoked>; read: <plugin:skill>; skipped: <skill: reason>
   Model: plan <none (bug) | T0|T1 Codex|Claude|Gemini> · build <T1|T2 Codex|Claude|Gemini>
   ```
   Title: a verb and the outcome, in the reporter's words. Two to five `Done when` lines (a plan child's verification boxes aside); more means two tickets. An approved picture gets a line: `Looks like <picture link> at <size, state>`, naming intended differences and parts a later ticket finishes. Numbers and kept rules must agree with it: if not, ask the owner which wins. For a visible bug, post your screenshot on the issue (`verify` step 3; `repro` adds one if you have none).
3. **Tiers and vendors**, before step 5 and any `deep-plan`, per sheepstack's `dispatch` steps 2 and 3 (`/sheepstack:dispatch`, Codex `$sheepstack:dispatch`).
4. **Labels.** Only existing ones. Set one from each `prefix:` family that fits (such as `area:`, `tier:`, `size:`: S under an hour, M a session, L means split it), and the repo's `needs-` label only when the owner must decide something. A family that duplicates a board field (such as `status:`) stays unset. A milestone only if one fits.
   **Epic and board.** Under an epic or plan parent, add it as a sub-issue: `gh api -X POST 'repos/{owner}/{repo}/issues/<parent>/sub_issues' -F sub_issue_id=<its .id>` (`gh api 'repos/{owner}/{repo}/issues/<n>' --jq .id`). A child whose PR waits on another's: `gh api -X POST 'repos/{owner}/{repo}/issues/<n>/dependencies/blocked_by' -F issue_id=<blocker's .id>`. GitHub caps a parent at 100 sub-issues: then move open ones to a fresh epic (`-F replace_parent=true`) and close the old one with a link. With `board`, a new ticket goes on the board with Status Backlog, the ready option (Todo or Ready) when it's next, or the needs-owner option. A sharpened ticket keeps its card.
5. **Spec review** (bugs with no planner). Save the issue body (`gh api 'repos/{owner}/{repo}/issues/<n>' --jq .body > <spec file>`), then have another vendor here review it at T1: Codex with the `codex exec` from `dispatch`'s Codex step plus `-C <your checkout>` and `-o <review file>` before the `-`, or Gemini as `dispatch`'s Gemini step starts it. The kickoff holds only `Review the spec in <spec file> with ponytail's ponytail-review and the closest pstack playbook, found by path per sheepstack's `pack-lookup`. Reply with the fixes; edit nothing.` Post the review file on the issue (`gh api 'repos/{owner}/{repo}/issues/<n>/comments' -F body=@<review file>`), then delete both files. Before `dispatch`, apply its fixes and add `Spec review: <vendor>, <pass | fixed N>`, else `Spec review: skipped`. Keep `Planned with:` true: `read:` is for slash-only pack skills whose `SKILL.md` you opened.
6. **Split what can run side by side.** A part worth over an hour that can be built, tested and merged without the rest, mostly in its own files, gets its own PR. Everything else stays as `Done when` lines. Measure a speed target before building: if the app already misses it, that fix is its own ticket. 2+ PRs become a parent and one child per PR (`deep-plan`). A builder question or review fix goes on its child; other finds go through `follow-ups`. List stale or duplicate tickets for the owner to close.

Reply with the issue link, new or sharpened, its Model line, and a line for each part left blank.
