# Setting up sheepstack

Everything past the README's quick start. `scripts/setup.py` reads the rule blocks in "Allow routine calls" from this file, so keep their fences (`json`, `toml`, `python`) and that heading.

## One command: `setup.py`

Once per machine, and again after a sheepstack change to "Allow routine calls" below:

```
gh auth login                                   # needed if your fork is private
gh repo clone <owner>/sheepstack                    # your fork; or git pull in your clone
python sheepstack/scripts/setup.py                  # python3 on Linux and macOS
```

It first checks `gh` and `git` against the versions the skills need (`MINIMUMS` in the script) and prints an upgrade link for any that are older; it never installs them. Then it installs the six plugins for Claude Code and Codex (whichever is on `PATH`), then merges the "Allow routine calls" rules below into your user settings, keeping `.bak` copies. It installs `gh-board-move` into `~/.local/bin` (see below). It sets `git config --global fetch.prune true`, so a branch GitHub deletes after a merge also drops out of every local clone's branch list on the next fetch. It also adds one user-level SessionStart hook that runs `scripts/prune-merged.sh --daily --yes` in the background, at most once a day per host: in every git checkout in the folder that holds your sheepstack clone (and its direct subfolders), it removes linked worktrees, plain clones in `<repo>.wt/` (as `codex-worker` and `gemini-worker` make), local branches and origin branches whose PR merged, with `prune`'s holds. It also fast-forwards your sheepstack clone when it sits clean on the default branch, so the hook never runs an old copy. Its last run is in `~/.claude/sheepstack-prune.log`; run it with no flags for a dry run. Rerunning is safe and skips packs already installed; add `--update` to refresh them. It also turns on Claude Code's auto-update for the sheepstack marketplace, so Claude Code pulls new pack versions at startup. Codex has no such setting; it upgrades git marketplaces itself at startup, and `--update` re-adds the packs. Then restart both, trust ponytail's two hooks and sheepstack's ship guard in Codex's `/hooks`, and run `/pstack:setup-pstack` once at a medium budget. Cloud sessions need none of this (see "Cloud sessions" below). The sections below are what the script does, by hand.

## By hand: Claude Code

```
/plugin marketplace add <owner>/sheepstack
/plugin install sheepstack@sheepstack
/plugin install ponytail@sheepstack
/plugin install pstack@sheepstack
/plugin install thermos@sheepstack
/plugin install egm@sheepstack
/plugin install unslop@sheepstack
```

We keep one install line per pack instead of plugin `dependencies` in `plugin.json`. With dependencies, sheepstack loaded from a folder (`--plugin-dir`, and `claude plugin eval .`) silently shows no skills, which breaks the trigger evals in `evals/`.

Then in `/plugin` → Marketplaces → `sheepstack`, turn on auto-update. Run `/pstack:setup-pstack` once at a medium budget, so pstack's own model defaults drop too (sheepstack's `budget` skill still wins).

## Cloud sessions (claude.ai)

Cloud sessions take plugins from the owner's claude.ai account. In a browser, open claude.ai/customize/plugins (the desktop app's "Add to this computer" buttons install on that computer only), choose Add, then Add marketplace, enter `<owner>/sheepstack` and turn on Sync automatically, then install each of the six plugins. Every new cloud session on that account downloads them at start, into `~/.claude/plugins/synced/`. A private fork works too: only that account reads it, through the Claude GitHub App.

Don't install sheepstack from an environment's setup script or a repo's `.claude/settings.json`. Setup runs before the session can reach a private repo, so the clone fails. A copy of the session's checkout freezes, its hooks drift from the checkout's, and Claude Code turns the plugin off ("plugin entry is off"). Cloud sessions don't install plugins that settings only declare.

Clone shallow on VMs. A session that only works on current files needs no history: `git clone --depth 1 --filter=blob:none <repo>` fetches the current files and skips old blobs, so past bloat costs nothing. If a merge or `git log` needs history later, run `git fetch --deepen=50`, or `git fetch --unshallow` for all of it. `repo-size` works in a shallow clone.

## By hand: Codex

```
codex plugin marketplace add <owner>/sheepstack
for p in sheepstack ponytail pstack thermos egm unslop; do codex plugin add "$p@sheepstack"; done
```

Then open `/hooks` in Codex and trust ponytail's two hooks and sheepstack's ship guard. Call a skill with `$sheepstack:pre-sign`, `$ponytail:ponytail-review` and so on. The marketplace is `.agents/plugins/marketplace.json` and the manifest is `.codex-plugin/plugin.json`. Both point at the same `skills/`.

## Allow routine calls

Auto mode in Claude Code and approvals in Codex stop routine calls more often than they stop harm. `scripts/setup.py` merges these at user level; to do it by hand, add them on each machine once. They let routine `git`, `gh` and read-only calls through and keep force-push, deletes and merges in front of a person or the classifier. Add a rule only for a call you have seen blocked more than once: `/permissions` → Recently blocked in Claude Code lists them.

**Claude Code**, merged into `~/.claude/settings.json` (Windows: `%USERPROFILE%\.claude\settings.json`). A matching `allow` rule skips the auto-mode classifier. `ask` beats `allow`, so the risky forms below always prompt. Auto mode ignores broad rules such as `Bash(*)` or `Bash(python*)` anyway, so don't add them.

```json
{
  "permissions": {
    "allow": [
      "Bash(git status *)", "Bash(git diff *)", "Bash(git log *)", "Bash(git show *)",
      "Bash(git rev-parse *)", "Bash(git branch *)", "Bash(git fetch *)", "Bash(git pull *)",
      "Bash(git add *)", "Bash(git commit *)", "Bash(git switch *)", "Bash(git checkout -b *)",
      "Bash(git -C * status *)", "Bash(git -C * diff *)", "Bash(git -C * log *)", "Bash(git -C * show *)",
      "Bash(git -C * rev-parse *)", "Bash(git -C * fetch *)", "Bash(git -C * add *)", "Bash(git -C * commit *)",
      "Bash(git merge *)", "Bash(git worktree list *)", "Bash(git worktree add *)", "Bash(git worktree remove *)", "Bash(git worktree prune*)", "Bash(git push *)",
      "Bash(gh pr view *)", "Bash(gh pr list *)", "Bash(gh pr diff *)", "Bash(gh pr checks *)",
      "Bash(gh pr create *)", "Bash(gh pr comment *)", "Bash(gh pr edit *)", "Bash(gh pr ready *)",
      "Bash(gh issue view *)", "Bash(gh issue list *)", "Bash(gh issue create *)",
      "Bash(gh issue comment *)", "Bash(gh issue edit *)",
      "Bash(gh run view *)", "Bash(gh run list *)", "Bash(gh run watch *)", "Bash(gh project *)", "Bash(gh-board-move *)",
      "Bash(gh api graphql *)",
      "Read(~/.claude/plugins/**)", "WebSearch"
    ],
    "ask": [
      "Bash(git push *--force*)", "Bash(git push -f*)", "Bash(git push * -f*)", "Bash(git push *+*)",
      "Bash(git push *--delete*)", "Bash(git push -d *)", "Bash(git push * -d *)", "Bash(git push * :*)",
      "Bash(git switch *--discard-changes*)", "Bash(git switch -f*)", "Bash(git switch * -f*)",
      "Bash(git worktree remove *--force*)", "Bash(git worktree remove * -f*)", "Bash(git worktree remove -f*)",
      "Bash(git branch *-D*)", "Bash(git branch *--delete*)",
      "Bash(gh api *DELETE*)", "Bash(gh api *PUT*)", "Bash(gh api graphql*mutation*)", "Bash(gh api graphql*@*)",
      "Bash(gh api graphql*--input*)", "Bash(gh repo delete *)",
      "Bash(gh project delete *)", "Bash(gh project field-delete *)"
    ]
  }
}
```

The `git -C <dir>` forms cover only calls with no risky flags; `push`, `switch`, `branch` and `worktree` stay in the plain form so their `ask` rules still catch `--force` and deletes. A `cd <dir> && git …` chain trips Claude Code's own safety check whatever the rules say, so skills use `git -C <dir>` instead. Plain `git worktree remove` is allowed because git refuses a worktree with uncommitted or untracked changes unless `--force` is given, so `ship-pr`'s sweep can run unattended. It does delete ignored files (`.env`, scratch), so the sweep checks for those first; `git branch -D` still asks, so merged local branches stay until you delete them. REST `gh api` isn't allowed: a glob can't tell a read from a `POST` or `PATCH` that force-moves a branch, so the classifier decides, and `DELETE` and `PUT` (API merges) always ask. `gh api graphql` is allowed, because a GraphQL write must spell `mutation` in the query: any call that contains it asks, and so does a query read from a file (`-F query=@q.graphql`, `--input`), since the glob can't see inside it. Claude Code also refuses to auto-run a command with an unchecked `$` variable, so put values in the query text rather than in GraphQL `$variables`. Board writes (`gh project item-add`, `item-edit`, `item-archive`, `field-create` and the rest) are allowed, so use `gh project`, not `gh api graphql`, for board edits; deleting a whole board or a field (which wipes that field's value on every card) still asks. `gh project` can't reorder cards, so `setup.py` installs `scripts/gh-board-move` into `~/.local/bin` (put it on `PATH`): `gh-board-move <PVTI_itemId> [PVTI_afterId]` runs only `updateProjectV2ItemPosition`, takes the board from the card, and moves it to the top when `afterId` is left out. `setup.py` drops the ask rule an earlier version set on every `gh api graphql` call. Also not listed, so the classifier decides: `gh pr merge`, `git reset`, `git checkout -- <path>`, `rm`, and anything that reaches a production host. On Windows, Claude Code can run commands through PowerShell, so `setup.py` also adds each `Bash(...)` rule as `PowerShell(...)`.

**Codex.** In a git repo Codex already runs `workspace-write` with `on-request` approvals, but `.git` stays read-only in the sandbox and the network is off, so every commit, fetch and `gh` call asks. In `~/.codex/config.toml` (Windows: `%USERPROFILE%\.codex\config.toml`), check that nothing sets `sandbox_mode = "read-only"` or the retired `approval_policy = "untrusted"`, then add:

```toml
approval_policy = "on-request"
sandbox_mode = "workspace-write"
approvals_reviewer = "auto_review"  # a reviewer model answers escalations instead of you, like Claude's auto mode
```

Then save this as `~/.codex/rules/routine.rules`. An `allow` rule runs the command outside the sandbox with no prompt. Rules match a prefix only, so `git push` and `git switch` are left out: `--force`, `--delete` and `--discard-changes` can come anywhere after them. They escalate to the reviewer.

```python
prefix_rule(
    pattern = ["gh", ["pr", "issue", "run"], ["view", "list", "diff", "checks", "status"]],
    match = ["gh pr view 7 --json body", "gh run list"],
    not_match = ["gh pr merge 7"],
)
prefix_rule(
    pattern = ["git", ["status", "diff", "log", "show", "fetch", "pull", "add", "commit", "merge"]],
    match = ["git fetch --prune", "git commit -m x"],
    not_match = ["git push --force", "git reset --hard", "git switch --discard-changes main"],
)
prefix_rule(
    pattern = ["gh", "project", ["list", "view", "create", "edit", "close", "copy", "link", "unlink", "mark-template",
        "field-list", "field-create", "item-list", "item-add", "item-create", "item-edit", "item-archive", "item-delete"]],
    match = ["gh project item-edit --id X --field-id Y --text z"],
    not_match = ["gh project delete 3", "gh project field-delete --id X"],
)
prefix_rule(pattern = ["git", "checkout", "-b"])
prefix_rule(pattern = ["gh-board-move"])
prefix_rule(pattern = ["git", "worktree", ["list", "add"]])
```

Check it: `codex execpolicy check --pretty --rules ~/.codex/rules/routine.rules -- git commit -m x` prints `allow`, and the same for `gh pr merge 7` prints no decision. Restart Codex to load it.

**Cloud sessions need none of this.** They don't read user settings, and they apply a repo's `.claude/settings.json` allow rules only in a project with one repo. sheepstack adds no settings to an app's repo.

## Other harnesses

The skills are plain `skills/<name>/SKILL.md` folders.

| Harness | How it gets sheepstack |
|---|---|
| Claude Code | the plugin, above |
| Codex CLI and desktop | the plugin, above |
| Cursor | reads Claude plugins and `.claude/skills/`. Copy or symlink `skills/*` into `~/.cursor/skills/` if the plugin isn't picked up |
| Gemini as a worker | nothing to install: `gemini-worker` copies the skills each run needs into its clone. Install the Antigravity CLI (`agy`) on the machine that runs workers and sign it in once with the owner's subscription |
| Gemini as the lead, others | copy or symlink `skills/*` into the harness's skills folder (`~/.agents/skills/` for most) |
