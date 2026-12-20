---
name: dispatch
description: "Use when the lead assigns a ticket or picks a model for any agent. Checks for overlapping tickets, names tier, vendor (Claude, Codex or Gemini), model and effort (never max), hands Codex and Gemini picks to their worker steps, and keeps one open PR per area."
---

# dispatch

1. **Still wanted?** Search open issues for the same screen, feature or code (`gh issue list --search "<words>" --state open`). If another ticket supersedes or overlaps this one, dispatch that one or fold both into one kickoff, and say which.
2. **Tiers.** A ticket's `Model:` line (sheepstack's `ticket` writes it) names a plan tier and a lower build tier, each set separately: `plan T0 · build T1`. Every ticket gets a plan; a bug's (`plan none`) comes from `bugfix` after the root cause, unless its fix spans areas. If it names no plan tier, plan at T1; if no build tier, build at T2.

   | Tier | Codex | Claude | Gemini | For |
   |---|---|---|---|---|
   | T0 | `gpt-6.3-astra` · high | `claude-fable-5-2` · medium | none | planning only: hardest design, only when the owner names it |
   | T1 | `gpt-6.3-astra` · medium | `claude-opus-5-5` · high | `gemini-4-neon` · medium, builds only | planning or building: judgment, unclear design, review, the lead, skills that steer workers |
   | T2 | none | `claude-sonnet-5-5` · high | `gemini-4-hydrogen` · high | building only: to a clear spec, ops, copy |
   | T3 | `gpt-6-luna` · high | `claude-haiku-5-5` · high | none | subagents only |

   When a model ships, change its row here. If the project's `AGENTS.md` has a tier table, it wins.
3. **Vendor.** Pick the planner's and the builder's vendor before anyone plans or specs the ticket: `ticket` writes both on its `Model:` line, and the planner named there runs `deep-plan`. Use the vendor the owner names. Otherwise plans and T1 builds go to Codex, T2 builds to Gemini. When Gemini can't take a pick now (a location block that `gemini-worker` found, or every machine with Gemini already runs a worker), don't wait: give it to the same tier's next vendor, Claude at T2 and Codex at T1, and the other only if that one is out too. Never move a pick up a tier. A `none` vendor never takes that tier. A vendor is set up if it is signed in on any machine you can reach, yourself or through a Remote Control session there. If it isn't, or its subscription has run out, use the tier's Claude cell. Subagents run at T3 on their harness's vendor: Haiku in Claude Code, Luna in Codex. Work that needs a tool only some vendors have goes to the first of them set up, in the order Gemini, Codex, Claude: an image tool (Gemini, Codex), a connector or a Claude-only harness (Claude). Write the pick on the kickoff's `Model:` line: `<tier> · <Claude|Codex|Gemini> <model> · effort <effort>`.
4. **Effort.** Use the effort in the vendor's cell. Stay within sheepstack's `budget` limits.
5. **One open PR per area.** List the open PRs and the top-level folders each touches. If an open batch PR already touches the same area, name its branch as the batch branch in the kickoff, so `ship-pr` joins it. If that PR is past `ship-pr`'s batch size, queue the ticket until it merges. The areas are the ones the project's `AGENTS.md` names, or else the top-level folders. A plan child, or any ticket that had "Blocked by" tickets and they have all merged, opens its own PR and may start while other PRs are open; "one open PR per area" applies only to tickets that join a batch.
6. **Plan first.** If the ticket's `Plan:` line still says `run deep-plan`, start its planner (step 3) on `deep-plan` (a Codex planner through `codex-worker`), which stops once the plan is in the issue, and wait for it. Builders start only from a ticket the planner marked ready, chores included; a bug is ready once its `Check:` line holds the report and steps; take the ready label off when the build starts.
7. Write the builder's kickoff with sheepstack's `worker-kickoff` (`/sheepstack:worker-kickoff`, Codex `$sheepstack:worker-kickoff`), with step 3's `Model:` line. When you start the worker's session yourself, that first message is the kickoff. Run this skill and `ticket` before you start it, so the worker doesn't redo them.

8. **A Codex or Gemini pick.** Run `codex-worker` or `gemini-worker`: it starts the worker in a plain clone, and you ship what it leaves.

Reply with one line per ticket: ticket, tier, vendor and model, effort, harness, and the reason for any change from the ticket.
