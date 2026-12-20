# Scheduled tasks

Every scheduled task sheepstack skills own, one section each, edited in place. When one changes, update the scheduled task in the same PR. Each runs in a fresh session.

| Task | Skill | Writes |
|---|---|---|
| Weekly pack check | `pack-scout` | one pack-scout PR, only when a pack changed |
| Weekly repo size report | `repo-size` | one pinned issue per repo, rewritten in place |

## Weekly pack check (`pack-scout`)

- Name: `Weekly pack check (sheepstack pack-scout)`. Cron: `41 4 * * 1` (UTC, Mondays). A fresh session each run.
- Prompt: "Weekly pack check for sheepstack. Medium effort, no subagents. If sheepstack's default branch has no `skills/pack-scout/check.py`, say 'pack check skipped: pack-scout not on main yet' and stop. Run `python3 skills/pack-scout/check.py`. On NO CHANGE, say 'No pack changes' and stop. On NO BASELINE or an error, report it in one line and stop. Otherwise follow `skills/pack-scout/SKILL.md` for what it listed, within `skills/budget/SKILL.md`: one pack-scout PR, ready for review, assigned to <owner login>, never merged. Open with one line on what changed upstream and whether anything in sheepstack broke."

## Weekly repo size report (`repo-size`)

- Name: `Weekly repo size report (sheepstack repo-size)`. Cron: `17 5 * * 1` (UTC, Mondays). A fresh session each run.
- Prompt: "Weekly repo size report. Medium effort, no subagents. If sheepstack's default branch has no `skills/repo-size/SKILL.md`, say 'repo-size skipped: not on main yet' and stop. Otherwise, for each git repo checked out in this session, follow that skill. Never commit, open a PR or delete anything. Finish with the skill's one-line reply for each repo."
