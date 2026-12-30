# Use sheepstack in a project

When the owner says "load sheepstack and <app>", the lead does this. Nothing is attached ahead of time.

1. **Attach both repos** the owner named: sheepstack (`<owner>/sheepstack`, the owner's fork) and the app's repo. Save them to the project so every thread gets them.
2. **Paste the skills block.** Put the "Workflow skills (sheepstack)" block from the README into the project's instructions.
3. **Check the app's `AGENTS.md`** for the facts sheepstack skills read, and list what's missing to the owner:
   - `Risky paths` (used by `pre-sign` and `review`)
   - optional: a `Merge rule` that says which PRs merge themselves (used by `ship-pr`). Without one, the owner merges every PR
   - a `Design` brief or a pointer to it (used by `ui-design`)
   - a `Verify` section naming the app's verify skill and its `verify/manifest.md` (used by `verify` and `repro`). If there are none, the first `verify` run drafts both, the manifest from `../skills/verify/manifest-template.md`
   - a `Repro` section, if bug reports carry data a worker must fetch (used by `repro`)
   - a tier table, only if it differs from `dispatch`'s
   - if the app has a GitHub Project board, link it to the repo (the board's settings, or the repo's Projects tab), so `ticket` finds it. Tickets need no other setup
   App facts go in the app's repo, never in sheepstack.
4. **Make the skills loadable.** Where sheepstack isn't installed as a plugin (a machine without it), read the skills from the attached clone: `skills/<name>/SKILL.md`. On the owner's machines, the owner runs the install in `setup.md` once.
5. **ponytail full, here only.** ponytail runs at `full` by default whenever it is enabled (its `hooks/ponytail-config.js`), so scope the plugin, not the level:
   - Local: in the app checkout, `claude plugin install ponytail@sheepstack --scope local` (Codex: enable it in that project only). Don't install ponytail at user scope, or every project gets it.
   - Cloud: the account's plugins reach every cloud session on it, so ponytail runs at full in all of them.
   - `PONYTAIL_DEFAULT_MODE=full` in an environment's variables pins it, in case someone set another default.
6. **Schedules.** The scheduled tasks sheepstack skills own are listed in `../schedules.md`. Create the weekly `repo-size` one for the app's repo from its prompt there, if the owner wants it.
7. **Check.** Ask a fresh session in the app to list the sheepstack skills it can see and its ponytail level.
