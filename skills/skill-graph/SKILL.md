---
name: skill-graph
description: "Use to check that sheepstack's own skills still fit together, after a skill changes or when pack-scout asks. Maps which skills call which, then finds orphans, broken references, duplicated instructions, skills doing more than one job, descriptions that don't trigger and project names."
---

# skill-graph

Budget: before following any pack file, read sheepstack's `budget` skill (`../budget/SKILL.md` from this skill). Its limits win over the pack's. Run in a sheepstack checkout. This is read-only, except for the fixes in step 5.

1. **Map.** Run `python3 skills/skill-graph/graph.py`. It prints which sheepstack skills each one names, which name it, the pack skills it calls, the skills nothing calls, eval cases and README rows for skills that don't exist, lines repeated across skills, and pairs of descriptions that share most of their words. From that, list:
   - **Orphans:** a skill nothing calls that isn't an entry point in the README's "Which skill when" table
   - **Broken references:** a step number, heading or path one skill cites in another that no longer says what the caller expects. Read each cited step
   - **Missing links:** a step that does by hand what another sheepstack skill already does, so it should call that skill
   - **Duplicates:** the same instruction kept in several skills, with the one place it should live. The `Budget:` line is required, not a duplicate
   - **One job each:** a skill whose steps do two unrelated jobs (split it), or two skills that answer the same request (merge them, or sharpen one description so they don't). Read each similar pair the script lists; most are fine
2. **Triggers.** Run the trigger evals in `evals/README.md`. A miss means the description doesn't match how people ask. Never a gate.
3. **Rules and prose.** List step 1's `Rule breaks` (graph.py checks the `AGENTS.md` rules a script can). Then run sheepstack's `trim-prose` over `skills/` and `AGENTS.md`, and fix what it finds in step 5's PR.
4. **Neutrality scan.** Run the scan from sheepstack's `review` skill (its step 4) over all of `skills/`, `README.md` and `AGENTS.md`, not only a diff. List hits as warnings.
5. **Fix the small things.** Reword a missed description (see Anthropic's `skill-creator`), fix a broken reference, and rename or delete a stale eval case, all in one PR: the open `pack-scout` PR when it called you, else your own. Anything bigger goes through `feature`.

Reply with each finding from steps 1 to 4, its `file:line`, and whether step 5 fixed it.
