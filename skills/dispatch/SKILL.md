---
name: dispatch
description: "Use when the lead assigns a ticket or picks a model for any agent. Checks for overlapping tickets, names tier, vendor (Claude, Codex or Gemini), model and effort (never max), hands Codex and Gemini picks to their worker steps, and keeps one open PR per area."
---

# dispatch

1. **Parked work first.** Start freed parked tickets (`pause`) before new ones.
   **Still wanted?** For several unordered ready tickets run `build-order` first. Search for overlapping screens, features or code (`gh issue list --search "<words>" --state open`). Dispatch overlapping or superseding issues instead or combine kickoffs. Say which.
2. **Tiers.** `ticket` sets plan and lower build tiers separately on `Model:` (`plan T0 · build T1`). Default a missing plan tier to T1 and build tier to T2. Every ticket gets a plan. A bug's (`plan none`) comes from `bugfix` after finding the root cause unless its fix spans areas.

   | Tier | Codex | Claude | Gemini | For |
   |---|---|---|---|---|
   | T0 | `gpt-6.3-astra` · high | `claude-fable-5-2` · medium | none | planning only: hardest design, only when the owner names it |
   | T1 | `gpt-6.3-astra` · medium | `claude-opus-5-6` · high | `gemini-4-neon` · medium | planning or building: judgment, unclear design, review, the lead, skills that steer workers |
   | T2 | `gpt-6.3-astra` · low | `claude-sonnet-5-6` · high | `gemini-4-hydrogen` · high | building only: to a clear spec, ops, copy |
   | T3 | `gpt-6-luna` · high | `claude-haiku-5-5` · high | none | subagents only |

   Update rows when models ship. Project `AGENTS.md` tier tables win.
3. **Vendor.** Pick both vendors before anyone plans or specs the ticket. `ticket` records both on `Model:`. The named planner runs `deep-plan`. Honor owner picks. Otherwise plans and T1 builds go to Codex, T2 builds to Gemini. Gemini never plans.

   A vendor is set up if signed in on any machine reachable directly or through a helper session. If that vendor can work there and the owner set no limit, start another worker. If the vendor isn't set up, its subscription ran out, `gemini-worker` found a location block or every machine with it is at its limit, use that tier's Claude cell immediately. If Claude is out too, use another eligible cell. Never use `none`, promote or borrow across tiers.

   Other subagents use their harness's vendor at T3 (`verify` follows the section below). For vendor-specific tools choose the first equipped vendor set up in order Gemini, Codex, Claude (Gemini or Codex for images, Claude for connectors or Claude-only harnesses). Write the kickoff's `Model:` as `<tier> · <Claude|Codex|Gemini> <model> · effort <effort>`.
4. **Effort.** Use cell effort within sheepstack's `budget`.
5. **One open PR per area.** List open PRs with touched top-level folders. Use project `AGENTS.md` areas or default to those folders. Name the matching open batch PR's branch in the kickoff for `ship-pr` to join. Past `ship-pr`'s batch size, queue the ticket until that PR merges. Plan children, tickets with all "Blocked by" tickets merged and small-ticket groups (`follow-ups` step 6, one kickoff and worker) open separate PRs and may start concurrently.
6. **Plan first.** For `Plan: run deep-plan`, start step 3's planner on `deep-plan` (Codex via `codex-worker`). Wait until it posts the plan in the issue and stops. Build only tickets the planner marked ready, chores included. Bugs are ready when `Check:` holds the report and steps. Remove the ready label at build start.
7. Use `worker-kickoff` (`/sheepstack:worker-kickoff`, Codex `$sheepstack:worker-kickoff`) with step 3's `Model:` line. Run this skill and `ticket` before starting workers to prevent repeats. When starting sessions yourself send kickoff first.
8. **A Codex or Gemini pick.** Run `codex-worker` or `gemini-worker`. The selected model only edits in a plain clone. Your T3 subagents run checks and you ship.

Reply per ticket in one line with ticket, tier, vendor, model, effort, harness and reasons for deviations.

## A tier for each check

Before `verify`, the shipping session uses the ticket's tier lines, adding eye checks only for what the real diff shows beyond them. With none, it lists what to prove from `Done when`, any approved picture and that diff, and picks tiers. No default or size-based tier. Ask:
- What decides pass or fail: a result to run, count or compare, or an eye? Measure a look where you can.
- What wrong result would look right to a weaker model, or right look wrong?
- What catches a miss next, and what does it cost?

Pick the cheapest of T1 to T3 you'd trust with that mistake. T3 is reliable when it runs or measures; by eye it misses subtle shapes and fails good screens. Tickets list only eye checks; `verify`'s arguments list command checks too: `T2 | <check> | <the mistake that decided it>`. Start one fresh subagent per tier.
