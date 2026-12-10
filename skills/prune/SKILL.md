---
name: prune
description: "Use to clean up merged worktrees and branches: at the start of every ship-pr run, after a merge, or when asked to tidy a checkout. Removes only what merged and is untouched, plus stale remote branches no PR uses, and lists everything it held back."
---

# prune

Budget: before following any pack file, read sheepstack's `budget` skill (`../budget/SKILL.md` from this skill). Its limits win over the pack's.

On a machine set up with sheepstack's `setup.py`, a daily hook (`scripts/prune-merged.sh`) already removes merged worktrees, merged plain clones in `../<repo>.wt/`, and their branches with these holds, plus step 4's remote branches; its log is `~/.claude/sheepstack-prune.log`. A fresh checkout (a cloud session, a new clone) has nothing to sweep and can't delete remote branches: stop there.

1. **Audit.** Record `df -h .`, run `git fetch --prune`, then pstack's audit script, `scripts/worktree-audit.sh -b origin/<default branch>` in its `poteto-mode` folder (find it with sheepstack's `pack-lookup` skill). Without pstack, read `git worktree list` and `git branch -vv`.
2. **Pick.** Touch only worktrees under `../<repo>.wt/`; the harness cleans its own, and the main checkout is never a target. Remove one only when its PR merged (or the batch PR it joined merged with its branch tip in it), it has no tracked edits (`wip:N`) or unpushed commits, `git -C <path> status --short --ignored` lists nothing ignored (`git worktree remove` deletes ignored files such as `.env` without `--force`), and no session worked in it recently. A closed but unmerged PR is not merged. The audit's `verify-recent-chat` sees Cursor sessions only, so also check this harness's open sessions for the path. When you can't tell, leave it. Leave a worktree with `wip` or recent use alone, as pstack's `playbooks/worktree-cleanup.md` step 4 says.
3. **Remove.** `git worktree remove <path>`, adding `--force` only when untracked scratch (`scratch:N`) is all that's left, with the files named. Then `git worktree prune`, plus `git branch -D <branch>` where it runs without a prompt (otherwise leave the branch), and record `df -h .` again, as that playbook's steps 1 and 5 do.
4. **Remote branches with no PR.** List `origin` branches with no open PR and no commit in the last 24h, leaving out the default branch, protected branches and any a workflow or Pages builds from. Delete each (`git push origin --delete <branch>`) only when a search of open issues and PRs for its name finds nothing; otherwise hold it. Note each tip sha first, so the reply can say how to restore one. Where the delete is refused, list them and stop.

Reply with what you removed (remote branches included), what you held back and why, and `df -h .` before and after.
