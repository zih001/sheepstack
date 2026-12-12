---
name: dispatch
description: "Use when the lead assigns a ticket or picks a model for any agent. Checks for overlapping tickets, names tier, vendor (Claude, Codex or Gemini), model and effort (never max), hands Codex and Gemini picks to their worker steps, and keeps one open PR per area."
---

# dispatch

1. **Still wanted?** Search open issues for the same screen, feature or code (`gh issue list --search "<words>" --state open`). If another ticket supersedes or overlaps this one, dispatch that one or fold both into one kickoff, and say which.
2. **Tier.** Use the tier on the ticket's `Model:` line (sheepstack's `ticket` writes it). If it names none, use T2.

   | Tier | Claude | Codex | Gemini | For |
   |---|---|---|---|---|
   | T0 | `claude-fable-5-2` | `gpt-6.3-astra` | none | hardest design, only when the owner names it |
   | T1 | `claude-opus-5-5` | `gpt-6.3-astra` | `gemini-4-neon` | judgment, unclear design, review, the lead, skills that steer workers |
   | T2 | `claude-sonnet-5-5` | none | `gemini-4-hydrogen` | building to a clear spec, ops, copy |
   | T3 | `claude-haiku-5-5` | `gpt-6-luna` | none | subagents and trivial jobs |

   When a model ships, change its row here. If the project's `AGENTS.md` has a tier table, it wins.
3. **Vendor.** T2 tickets go to Gemini where it is set up, else Claude. A tier with no model for a vendor never goes to that vendor. T1 stays on Claude; Gemini may take some T1 planning or review, and Codex runs T1 only when the owner names it. Subagents stay on Claude. Work that needs a tool only some vendors have goes to the first of them set up, in the order Gemini, Codex, Claude, at any tier: an image tool (Gemini, Codex), a connector or a Claude-only harness (Claude). Write the pick on the kickoff's `Model:` line: `<tier> · <Claude|Codex|Gemini> <model> · effort <effort>`.
4. **Effort.** High for T2 on any vendor, and for judgment or unclear work. Medium otherwise. Stay within sheepstack's `budget` limits.
5. **One open PR per area.** List the open PRs and the top-level folders each touches. If an open batch PR already touches the same area, name its branch as the batch branch in the kickoff, so `ship-pr` joins it. If that PR is past `ship-pr`'s batch size, queue the ticket until it merges. The areas are the ones the project's `AGENTS.md` names, or else the top-level folders. A plan child, or any ticket that had "Blocked by" tickets and they have all merged, opens its own PR and may start while other PRs are open; "one open PR per area" applies only to tickets that join a batch.
6. Write the kickoff with sheepstack's `worker-kickoff` (`/sheepstack:worker-kickoff`, Codex `$sheepstack:worker-kickoff`), with step 3's `Model:` line. When you start the worker's session yourself, that first message is the kickoff. Run this skill and `ticket` before you start it, so the worker doesn't redo them.

7. **A Codex or Gemini pick.** Run `codex-worker` or `gemini-worker`: it starts the worker in a plain clone, and you ship what it leaves.

Reply with one line per ticket: ticket, tier, vendor and model, effort, harness, and the reason for any change from the ticket.
