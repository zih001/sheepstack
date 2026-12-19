---
name: pack-scout
description: "Use to vet the packs sheepstack imports, on request or when a pack changes upstream. Lists changed pack skills and the sheepstack steps that call them, fixes broken callers, keeps packs.lock.json current, and ranks adoptions, skips and budget risks."
---

# pack-scout

Budget: before following any pack file, read sheepstack's `budget` skill (`../budget/SKILL.md` from this skill). Its limits win over the pack's. Run in a sheepstack checkout. This is read-only, except for `packs.lock.json` and the one PR in step 7.

1. **Anything new?** `python3 skills/pack-scout/check.py` compares each pack's upstream with the commits pinned in `packs.lock.json`, with no model. If it prints `NO CHANGE` and the owner didn't ask for a full run, stop there. Otherwise vet only the packs it lists, or all of them for a full run or when there is no baseline.
2. **What changed.** Read the pack sources from `.claude-plugin/marketplace.json` and `packs.tracked.json` (packs read by path, never installed). Clone each pack into scratch with `git clone --filter=blob:none`. Run `git log --name-status <baseline commit>..HEAD -- <plugin path>`, where the plugin path is the repo root or the `git-subdir` path. Mark each skill, playbook, command and agent file as added, changed, renamed or removed. Read the changelog for the same range if the pack has one. For a full run, list every skill, playbook, command and agent instead.
3. **Read each new or changed item** in full, plus its frontmatter. Note:
   - what it does, and which sheepstack step it could serve, or none. One that serves a step no sheepstack skill calls is a gap
   - whether it is slash-only (`disable-model-invocation: true`), so callers read it by path
   - risks against sheepstack's `budget`: fan-out, model or effort picks, standing loops, halts that wait for typed commands
4. **Caller check.** For each changed, renamed or removed pack item, grep sheepstack for its name: `rg -n '<name>' skills README.md AGENTS.md`. List each caller with its `file:line`. For a change, re-read the caller's step against the new text, and flag any step that no longer matches.
5. **Fix broken callers.** Give a caller a renamed or removed item's new name or replacement step. If that isn't quick, pin the pack at its baseline commit instead: `"sha"` in `.claude-plugin/marketplace.json` and `"ref"` in `.agents/plugins/marketplace.json` (a tracked pack: `"sha"` in `packs.tracked.json`). Say so in the report.
6. **Check our side.** Run sheepstack's `skill-graph` (`/sheepstack:skill-graph`, Codex `$sheepstack:skill-graph`). A pack change can break a trigger or a link that no grep finds. Its `Pack skills no step names` list is every pack skill we ignore, not only the changed ones: report each one that would serve a sheepstack step as a gap, once: skip one an earlier pack-scout PR already reported, and the rest without listing them.
7. **Keep state flat.** Overwrite `packs.lock.json` with today's date and each pack's head commit, one key per pack name in either file (a pack pinned in step 5 keeps its baseline). Never append a history: git log and the PRs hold it. Put the lock update, the step 5 and step 6 fixes and the report in one PR. If a pack-scout PR is open, push to it and update its body. Trials live in the project's tracker, not in sheepstack: open a trial ticket only for the one pick, and only when no pack-scout trial ticket is open.

Reply with a short report:
- **Changed:** each pack item, its change, and our callers
- **Broken:** callers that need a fix, with the PR link
- **Gaps:** pack items, changed or not, that serve a sheepstack step nothing calls
- **Our side:** `skill-graph`'s report, in one line per finding
- **Adopt:** at most 3, ranked, each naming the sheepstack skill it serves and its budget risk
- **Skip:** each with a one-line reason
- **One pick:** the single adoption most worth a trial now, with its source

Change no sheepstack skill beyond the step 5 and step 6 fixes. Adoptions go through `feature` like any other change.

A weekly scheduled task runs step 1 and stops there unless a pack changed. Its prompt is in sheepstack's `schedules.md`.
