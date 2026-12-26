---
name: pause
description: "Use when a ticket in progress has to wait for another one, when asked to pause or park work, or to restart paused work. Parks it as a blocked-by link plus a short note in its draft PR, and picks it back up from GitHub's current state."
---

# pause

Budget: before following any pack file, read sheepstack's `budget` skill (`../budget/SKILL.md` from this skill). Its limits win over the pack's.

GitHub holds all of it: the blocked-by link is the order and the draft PR is the note. Write neither in a comment, a board, a handoff file or memory, where it goes stale.

**Park.** When the ticket can't go on until another ticket lands, don't wait in the session: every later step rereads it.
1. Push, and keep the PR a draft (open one if there is none).
2. Put a `## Resume` section of at most 15 lines in the PR body: what is proven, decisions the ticket doesn't hold, traps, the next step. Leave out what the diff or ticket already shows.
3. Add the blocked-by link if it's missing (`ticket` step 4 has the command). Then end the session.

**Pick up.**
1. List the open draft PRs with a `## Resume` section: `gh api 'repos/{owner}/{repo}/pulls?state=open&per_page=100' --jq '.[] | select(.draft and ((.body // "") | test("(?m)^## Resume"))) | .number'`.
2. A PR is free when each ticket it closes has no open blocker: `gh api repos/{owner}/{repo}/issues/<ticket> --jq .issue_dependencies_summary.blocked_by` is 0.
3. Claim it before starting anyone: read the PR body again, and if the note is still there, delete it from the body and paste it into the kickoff. If it's gone, someone else has the ticket: skip it. Then start one fresh worker on the branch, and put the note back if the worker can't start. The gap between that read and the delete is seconds, so if two leads dispatch in one repo, let only one of them pick up.
4. The worker carries on with pstack's `playbooks/session-pickup.md` (in the `poteto-mode` folder; `pack-lookup` finds it). If its session can push only its own branch, it merges the parked branch into that, opens its own PR and closes the old one.
