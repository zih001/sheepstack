---
name: ticket
description: "Use when writing, filing or sharpening an issue, ticket or spec, from a request, a bug report or a plan. One template: goal, done-when, verify or repro plan, plan and build tiers and vendors, labels. Updates an open duplicate instead of filing a new one."
---

# ticket

The issue body is the spec. `deep-plan` writes its plan into the same body, `worker-kickoff` copies its `Done when` verbatim, `dispatch` reads its `Model` line, and `verify` or `repro` follow its `Check` line. Read the repo's facts live each time:
- **Board:** the project linked to the repo, found with sheepstack's `board` (`/sheepstack:board`, Codex `$sheepstack:board`).
- **Labels:** `gh label list -L 200`. **Milestones:** `gh api 'repos/{owner}/{repo}/milestones'`.
- **Epic:** an open issue titled `Epic: ...` that the work belongs to.
- **Names:** on GitHub (issues, PRs, comments, assignees), name a person by their GitHub login; the owner's is `gh api user --jq .login`. Leave off the `@` unless you mean to ping them. A spec, plan or decision names no one: it says "the owner" and links the comment where they decided. Never a chat display name, "the user" or the agent's own name.

1. **Look first.** Search open issues for the same goal (`gh issue list --search "<words>" --state open`, or `gh api` search). If one exists, sharpen that body and say so.
2. **Write the body:**
   ```
   Part of #<epic>, if it belongs under one.

   Goal: <one sentence: who gets what>
   Done when:
   - [ ] <an outcome someone can observe on the real surface, not a task>
   Check: <feature: the verify-skill entry to drive and the evidence to attach | bug: the report, surface, steps, expected vs actual, for `repro`>
   Plan: <"none needed" for a small change, else "run deep-plan" (it fills this in)>
   Planned with: <skills invoked>; read: <plugin:skill>; skipped: <skill: reason>
   Model: plan <none | T0|T1 Codex|Claude|Gemini> · build <T1|T2 Codex|Claude|Gemini>
   ```
   Title: a verb and the outcome, in the reporter's words. Two to five `Done when` lines (a plan child's verification boxes aside); more means two tickets. For a visible bug, post your screenshot on the issue (`verify` step 3; `repro` adds one if you have none).
3. **Tier and vendors** from sheepstack's `dispatch` table (`/sheepstack:dispatch`, Codex `$sheepstack:dispatch`): a plan tier and a lower build tier per `dispatch` step 2, each with its vendor per step 3. Name vendors only: model and effort come from the table's cell, so a ticket never holds a stale model id. Do this before step 5 and before any `deep-plan`.
4. **Labels.** Only ones that already exist: never create a label. Set one from each `prefix:` family that fits (such as `area:`, `tier:`, `size:`: S under an hour, M a session, L means split it), and the repo's `needs-` label only when the owner must decide something. A family that duplicates a board field (such as `status:`) stays unset. A milestone only if one plainly fits.
   **Epic and board.** Under an epic or plan parent, open the body with `Part of #<parent>.` and add it as a sub-issue: `gh api -X POST 'repos/{owner}/{repo}/issues/<parent>/sub_issues' -F sub_issue_id=<its .id>` (`gh api 'repos/{owner}/{repo}/issues/<n>' --jq .id`). A child whose PR waits on another's: `gh api -X POST 'repos/{owner}/{repo}/issues/<n>/dependencies/blocked_by' -F issue_id=<blocker's .id>`. GitHub caps a parent at 100 sub-issues: when an epic fills with closed items, move the open ones to a fresh epic (`-F replace_parent=true`) and close the old one with a link. With `board`, a new ticket goes on the board with Status Backlog, the ready option (Todo or Ready) when it's next, or the needs-owner option. A sharpened ticket keeps its card. If the board can't be written, file the issue anyway.
5. **Spec review** (bugs and features). Save the issue body (`gh api 'repos/{owner}/{repo}/issues/<n>' --jq .body > <spec file>`), then have another vendor here review it at T1: Codex with the `codex exec` from `dispatch`'s Codex step plus `-C <your checkout>` and `-o <review file>` before the `-`, or Gemini as `dispatch`'s Gemini step starts it. The kickoff holds only `Review the spec in <spec file> with ponytail's ponytail-review and the closest pstack playbook, found by path per sheepstack's `pack-lookup`. Reply with the fixes; edit nothing.` Post the review file on the issue (`gh api 'repos/{owner}/{repo}/issues/<n>/comments' -F body=@<review file>`), then delete both files. Before `dispatch`, apply its fixes and add `Spec review: <vendor>, <pass | fixed N>`, else `Spec review: skipped`. Keep `Planned with:` true: invoked skills, then `; read: plugin:skill` for slash-only pack skills whose `SKILL.md` you opened.
6. **Split only for separate PRs.** Steps inside one PR stay as `Done when` lines; 2+ PRs become a parent and one child per PR (`deep-plan`). A PR's follow-up (builder question, review fix) goes on its child or a new one, always with a Model line. List stale or duplicate tickets for the owner to close.

A missing piece is a line in your reply.

Reply with the issue link, whether it was new or sharpened, its tier, model and effort, and any part left blank.
