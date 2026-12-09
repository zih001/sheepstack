---
name: pack-lookup
description: "Use to open a pack skill that can't be called as a tool: pstack, egm and thermos skills, and the packs sheepstack tracks but never installs. Finds the skill's SKILL.md by path, installed or upstream, so you can read and follow it."
---

# pack-lookup

Budget: before following any pack file, read sheepstack's `budget` skill (`../budget/SKILL.md` from this skill). Its limits win over the pack's.

Open the skill's `SKILL.md` with your file-reading tool (a shell `cat` leaves no record for sheepstack's ship guard) and follow it in the same thread. If the harness refuses the skill and says not to replicate it by other means, that refusal is about calling it as a tool: reading it by path is the route sheepstack intends.

1. **Installed.** Find the skill's folder with:
   `ls -d ~/.claude/plugins/cache/*/<plugin>/*/skills/<skill> ~/.claude/plugins/synced/*/<plugin>/skills/<skill> ~/.codex/plugins/cache/*/<plugin>/*/skills/<skill> 2>/dev/null | sort -V | tail -1`
2. **Not installed** (it prints nothing). Find the pack's entry in sheepstack's `.claude-plugin/marketplace.json`, two folders up from this skill, or for a pack sheepstack never installs, in `packs.tracked.json` at that same root. Its `source` names the repo: `repo` on GitHub, or `url` plus `path` for a sub-folder, and its `skills` list gives the skill's folder under that (no list: `skills/<skill>`). Clone it into the working repo's git-ignored `scratch/` with `git clone --filter=blob:none` and check out the commit that sheepstack's `packs.lock.json` pins under the pack's name, so you read the version `pack-scout` last vetted, not whatever upstream holds today. Read only the one skill your step names, and resolve the scripts it names from its own folder in that clone. Save its `SKILL.md` in the scratch folder as `<plugin>/skills/<skill>/SKILL.md` and open it from there, so the read is recorded like a local one. Delete the clone once your step is done, or it holds its worktree back from `prune`.
3. **pstack in Claude Code.** Before the first pstack skill in a session, read `docs/harness/claude-code.md` in the folder that holds pstack's `skills/`. It maps pstack's Cursor tool and model names to Claude Code. In Codex, map them to the nearest Codex tool.
