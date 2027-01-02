---
name: budget
description: "Use before following any pack file or before starting subagents. sheepstack limits on effort, models and subagent counts, which win over any pack default."
---

# budget

These rules win over any pack file a sheepstack skill tells you to follow (every pack in sheepstack's `packs.lock.json`). Packs are written for large team budgets. Ours are individual subscriptions.

- **Effort:** medium or high. Use xhigh only when the owner names it for this task. Never use max.
- **Models:** use the tiers in sheepstack's `dispatch` skill. Ignore a pack's own model picks.
- **Subagents:** at most 3 running at once, and at most 3 for any one pack step. No multi-vendor panels unless the owner asks. Lookups and small checks go to a subagent, never to a new session.
- **Spec and plan reviews:** a subagent in your own harness, never a separate Codex or Gemini run. Three such Codex runs used about 30% of a 5-hour window.
- **egm reviews:** at most 3 reviewer personas per stage. Run the stages in order and skip any stage the size rule doesn't need.
- **Edit-only workers:** `edit-only.js watch` in this folder stops a worker past 20 points of a 5-hour window, 5M input tokens or 60 shell commands (one bad build took 51, 10M and 78). The owner can raise a cap for one ticket.
- **Fix rounds:** 2 per ticket, counted together over its checks, CI, `verify` and `review`. A round is one set of fixes sent back after the build was handed over. After the second, stop and send the ticket back as `verify` step 5 says. A new plan starts the count again.
- **Accounts:** with several for one vendor, use the order and reserve the project's instructions or launcher give. With neither, use the first until it runs out. Codex reviews on a PR spend one account, whichever you run on.
- **Cursor-only steps:** skip any pack step that calls Cursor tools sheepstack doesn't install: `/deslop`, `control-ui` and `control-cli` (sheepstack's `verify` skill replaces both), Cursor's `/loop`, Automations and Bugbot.
- **Skipped pstack pass:** `technical-writing`, which `poteto-mode` runs on PR text. sheepstack's `trim-prose` runs `no-comments` itself.
- **Owner-only pack skills:** pstack's `sharpen` and `reframe` run only when the owner types them. They deepen a request, which can grow the work after it; ponytail's smallest change stays the default.
- **No standing work:** start no automations, scheduled tasks or background loops a pack suggests unless the owner asks. The owner-approved tasks sheepstack skills own are listed in sheepstack's `schedules.md`.
- **Small change** (50 changed lines or fewer outside tests and docs, no `Risky paths` match, no new shared part or kind): the ticket is the plan, and this replaces the order in `feature`, `bugfix`, `review` and `verify`. Open the PR as soon as the code is done. Beside CI run only `review` steps 5c and 6 and one look by the builder: the screens the ticket names, before and after, at the smallest size they show, beside any approved picture, posted as the `verify` comment. No other review step, no verify subagent, no wider comparison.

If a pack step can't run inside these limits, do the smaller version and say what you cut.
