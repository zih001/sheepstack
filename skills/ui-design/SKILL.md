---
name: ui-design
description: "Use for any UI work that changes how a screen looks: polish, redesign, a new screen, or UI that looks AI-generated. Reads the app's design brief from its repo, then runs heydamir's unslop with it."
---

# ui-design

Budget: before following any pack file, read sheepstack's `budget` skill (`../budget/SKILL.md` from this skill). Its limits win over the pack's.

Game art (pieces, frames, boards, card backs, effects) goes through `game-art`. On a game screen, tell `unslop` in step 3 to skip its motion and visuals passes: game motion is wanted there.

Before you add a part or text to a screen, run `reuse-first`, unless `feature` already did.

1. **Read the brief.** Find the app's design brief: the `Design` section of its `AGENTS.md`, or the doc that section points to. It holds the style, modes, palette, type and the look the app wants, with its values as tokens (`design-tokens` holds the format). The brief wins over any default.
2. **No brief, or one without tokens?** Run `design-tokens` to draft it from what the product already has (logo, real brand colors, fonts, the screens that already look right), put it where the `AGENTS.md` would point, and include it in the same PR so the owner can correct it.
3. **Run `unslop`.** Use heydamir's `unslop` plugin, not pstack's prose `unslop`. In Claude Code call `/unslop:unslop <screen>`, and in Codex `$unslop:unslop <screen>`. Tell it the brief is the brand and the direction. With a brief, it should polish within it rather than invent a new direction.
4. **Prove it.** Take before and after screenshots of each screen you changed and attach them to the PR. Take them with sheepstack's `verify` skill. Inside `feature`, its later verify step takes them, so don't run it twice.
5. **Keep the brief current.** If the work settles a new design decision, such as a token, a component rule or a color, edit the brief in place in the same PR and rebuild with `design-tokens` step 2. Replace the old rule rather than adding a new one beside it, so the brief stays one page.

Then run `review` on the diff, unless `feature` called you: its review step runs it once.
