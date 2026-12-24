---
name: reuse-first
description: "Use before adding anything new to a screen or to shared code (a look, part, sentence, icon, kind or rule), and when the owner asks if something is custom, shared, approved or enforced, or corrects the same thing twice. Reuses what the app has, adds the rest to its shared list, and names the check that refuses one-offs."
---

# reuse-first

Budget: before following any pack file, read sheepstack's `budget` skill (`../budget/SKILL.md` from this skill). Its limits win over the pack's.

The owner should never have to ask "is this custom, or shared and enforced?". Answer it before they see the work. This covers what a user sees and what other code builds on; a helper only one file uses needs none of it.

1. **Look for it.** Search the shared parts, tokens, text lists and kinds that the project's `AGENTS.md` and design brief name, then the code. Open the file: a picture or your memory doesn't show what is shared.
2. **Use it, or add to its list.** If it fits, use it unchanged, through the same code. If it nearly fits, extend the shared part. If nothing fits, add a new kind or entry to the shared list, with a decision record if the project keeps them. Never build a one-off inside a screen. A shared part takes a kind and its data, never a free style or sentence.
3. **Name what enforces it.** Take the first that works: a type the wrong version can't satisfy, a lint or CI check, a test. A check counts once you have seen it fail on a wrong example, and its message must name what to use and the file where a new case belongs. If old cases exist, refuse only new ones. With no check yet, add one to this change's `Done when`. Say so when a check doesn't run in CI.
4. **Say it up front.** Put this table with the mock-up, the ticket and the PR:

   | Part or text | Reused, extended or new | Its file | What refuses a one-off |
   |---|---|---|---|

   The owner still judges how it looks. Don't ask them whether to share or enforce it: that is always yes.
5. **Corrected twice?** Follow pstack's `correct` (slash-only: open it with `pack-lookup`) for that one mistake, in this change or its own `ticket`. Another written rule isn't a fix.
