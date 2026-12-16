---
name: art-direction
description: "A step of game-art, not an entry point. Settles or recovers one consistent visual style for a set of game pieces before production: small rounds the owner judges at play size, an approved style card, and a sample screen assembled in code from the approved pieces."
---

# art-direction

Budget: before following any pack file, read sheepstack's `budget` skill (`../budget/SKILL.md` from this skill). Its limits win over the pack's.

Work in the project's git-ignored `scratch/`. Read its `AGENTS.md` and design brief, and start from samples it already has. `art-paint` steps 1, 2 and 4 say who paints, how to study references and how to throw out slop: follow them here too.

1. **Agree on the job.** Ask the owner what players must notice first, what should stay quiet, and what to keep or avoid in each example. Check the smallest display size and the values the game really shows. Write one hard case per piece, such as the widest number beside the longest name. Split the brief into rules for people and exact wording for the painter, and mark open questions. Paint nothing until the owner approves it.
2. **Keep the wording stable.** Write the painter's prompt as named paragraphs, each with a version and a status (draft, approved or retired). Describe visible marks and where they sit. Build each prompt from whole paragraphs in a fixed order and read it for missing or conflicting lines. A change is a new version with its reason. Give each reference image one job, such as matching a colour, crop away what distracts, and say what to ignore.
3. **Test one decision per round.** Settle the surface the pieces share first, then judge one representative piece on it at a time. Show two small options that differ in one thing. If a result surprises you, run the same wording twice within the agreed spend before you change it. Compare with the last approved sample. If fixes lose something the owner liked, go back to that sample and try another way. Wait for a pick before you widen the set.
4. **Show what players see.** Place both options among their neighbours at play size with real values, on a page copied from `mock-up`'s `page.html` and shot with its `shot` command (skip its check: there is no bundle yet). Check what fits, what gets covered, and how each mark reads against what sits right behind it: aim for a contrast of at least 3:1. Compare every member of a set with the same targets, and when several fail, test one shared change. Show the owner's pick and the failed checks side by side.
5. **Reuse the paint.** Code places the pieces and supplies exact values. If plain type clashes with the art, judge one painted sheet of digits and signs, then build numbers from it. Approve a piece at rest before any motion, and preview motion with the real outcome. At the size extremes, try plain resizing before you split a frame into parts.
6. **Keep every round.** Each round folder holds the question, the exact prompt and its paragraph versions, the references and their jobs, the settings, the cost, the images, the checks, the reviewers' notes and the owner's verdict. Mark pending decisions as pending. Freeze approved files and index them by round. A change of direction starts from a saved pick.
7. **Approve the set together.** Write a style card: each pick, its file, its recipe, the variation allowed and the checks still open. Assemble a representative screen in code from those very pieces, as in step 4, and label stand-ins. Get the owner's verdict on the whole screen. A fix redoes only the layer it touches and that layer's checks.

Stop before production and return to `game-art` step 1. The brief records the paths of the style card and the approved screen (the theme's hero). Reply with those paths, the spend and the open decisions.
