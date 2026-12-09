---
name: game-art
description: "Use when asked to make or redo game art: dice, frames, borders, boards, mats, card backs, icons, backgrounds, textures, effect strips, or a whole asset set for a game. Entry point that chains the art brief, art-paint, art-bundle, verify and review, ending in an asset bundle the front end loads."
---

# game-art

Budget: before following any pack file, read sheepstack's `budget` skill (`../budget/SKILL.md` from this skill). Its limits win over the pack's.

The output is always an asset bundle (`art-bundle` holds its layout), never loose images. A screen asks the bundle for a role, such as "the panel frame", so one painted asset serves every screen that needs it.

Painting is not shipping. Steps 1 to 4 and `art-bundle`'s build, check and look run in the app repo's git-ignored `scratch/`, with no worktree or PR. Start `feature` only when the bundle goes into an app repo at step 5, unless `feature` already brought you here through `ui-design`. It gives you the worktree, the playbook, verify, review and the PR, and comes back here at its Look step.

Art that stays in scratch ends on its ticket: post the boards and picks the owner must see as one captioned comment, the way `verify` step 3 posts evidence. With no ticket, or no way to attach, save them where the project keeps shared files and link them from the ticket. Raw painter output stays in scratch.

1. **Read the brief.** Find the app's design brief as `ui-design` step 1 does. Its art part names the reference style, the modes (light and dark), the palette roles by token name, the approved hero image per theme, the bundle's folder and any byte budget. No approved hero for a theme: settle the look first with pstack's `playbooks/prototype.md` (find the folder with `pack-lookup`). `art-paint` steps 2 and 3 make its variants, the owner picks, and the pick goes into the brief when the art ships. Paint nothing else until then.
2. **Map before you paint.** Run `art-map`. It decides, slot by slot, what is painted, what is reused and what stays in code, and names the asset ids still to paint.
3. **List before you paint.** Add one row to the bundle's `manifest.json` for each id `art-map` named that has none: id, role, style (the theme), size on screen, whether it needs transparency, and its stretch insets or variant set if it has them. Roles: `texture`, `frame`, `border`, `divider`, `backdrop`, `piece`, `icon`, `fx-strip`.
4. **Paint.** Run `art-paint` for the rows that need a painter.
5. **Bundle and wire.** Run `art-bundle`. It builds the files and lists what is missing, unused or duplicated. Then run `art-map` again to wire each slot's component to its asset and clear the map warnings.
6. **Keep it cheap to draw.** On screen, art is flat images that get swapped, such as a die that is one image per face with a few variants. Animate only `transform` and `opacity`. No WebGL, no runtime animation player, and honor reduced motion.
7. **Prove it.** Once it ships, `feature`'s verify step must show a screenshot of the art in the app at its real size, in every theme.

Reply with the bundle's path, the assets added or reused, the `art-bundle` check output, and what the owner still has to approve.
