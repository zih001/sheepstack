# sheepstack 🐑

Coding agents are a flock: quick, eager, and inclined to wander off. sheepstack is the corgi. It herds them from ticket to plan, build, proof, review and one squashed PR, in Claude Code and Codex.

The herding lives in short skills that only set the order of the steps. The know-how comes from other skill packs, which sheepstack calls by name and serves live from upstream through its own marketplace. When a pack improves upstream, every sheepstack skill that calls it gets the update with no edit here.

## Quick start

**Claude Code**

```
/plugin marketplace add zih001/sheepstack
/plugin install sheepstack@sheepstack
```

Install the packs too, one line each: `ponytail`, `pstack`, `thermos`, `egm` and `unslop` (`/plugin install pstack@sheepstack` and so on). Then turn on auto-update for the `sheepstack` marketplace in `/plugin`.

**Codex**

```
codex plugin marketplace add zih001/sheepstack
for p in sheepstack ponytail pstack thermos egm unslop; do codex plugin add "$p@sheepstack"; done
```

Then trust the hooks in Codex's `/hooks`.

**Both at once**, plus allow rules for routine `git` and `gh` calls: clone the repo and run `python scripts/setup.py`. [docs/setup.md](docs/setup.md) says what it changes, and covers cloud sessions and other harnesses.

## Calling a skill

Claude Code: `/sheepstack:<skill>`. Codex: `$sheepstack:<skill>`. Agents also pick a skill from its description, but a block in the project's `AGENTS.md` makes it reliable:

```markdown
## Workflow skills (sheepstack)
- Lead: `ticket` to write one; `dispatch` to assign it; `worker-kickoff` to brief the agent that takes it.
- Owner, lead, planner and worker are roles, not separate chats: one session can hold several roles, but nobody reviews their own work. The lead dispatches. The owner makes decisions and reviews and merges PRs outside the project's `Merge rule`. Without one, only small fixes merge themselves. Skill and design changes go to the owner one item at a time.
- Worker: start from your kickoff, then `feature` for a planned change or `bugfix` for a bug. They chain `deep-plan`, `ui-design`, `repro`, `verify` and `review` for you.
- Release: `pre-sign` before signing or tagging.
- Calls: Claude Code `/sheepstack:<skill>`, Codex `$sheepstack:<skill>`.
- ponytail runs at `full` in every session here. If its start-up note doesn't say `full`, run `/ponytail full` (Codex: `$ponytail:ponytail full`).
```

[docs/new-project.md](docs/new-project.md) walks through adding sheepstack to an app: the facts its skills read from the app's `AGENTS.md`, and keeping ponytail to that project.

## Which skill when

| When | Skill |
|---|---|
| Writing or sharpening a ticket or spec | `ticket` |
| Deciding what to build next, or big work keeps waiting behind follow-ups | `build-order` |
| Something wrong outside the ticket, or a pile of follow-ups to judge | `follow-ups` |
| Assigning a ticket or picking a model | `dispatch` |
| Handing a ticket to an agent, or starting one yourself | `worker-kickoff` |
| Building a feature or planned change | `feature` (chains `deep-plan`, `ui-design`, `verify`, `review`) |
| Fixing a bug, error or regression | `bugfix` (chains `repro`, `verify`, `review`) |
| Planning a ticket before it's built (bugs plan in `bugfix`) | `deep-plan` |
| Reproducing a bug as a failing test | `repro` |
| Proving a change works on the real surface | `verify` |
| Changing how a screen looks | `ui-design` |
| Making game art: dice, frames, boards, icons, effects | `game-art` |
| Adding a part, text or kind, or making a repeated correction stick | `reuse-first` |
| Mocking up a screen as an image or GIF | `mock-up` |
| Storyboarding a flow of play, step by step | `storyboard` |
| Every PR, before it goes to the owner | `review` (ends with a receipt of the skills that really ran) |
| Starting a worktree, joining a batch PR, merging a PR or handing it to the owner | `ship-pr` |
| Pausing a ticket that waits on another, or restarting paused work | `pause` |
| Cleaning up merged worktrees and branches | `prune` |
| Before signing or tagging a release | `pre-sign` |
| Reading or writing a GitHub Projects board | `board` |
| Checking how big a repo is getting | `repo-size` |
| Agent-facing prose (a skill, `AGENTS.md`, rules) changed or grew | `trim-prose` |
| Vetting the packs sheepstack imports | `pack-scout` |
| Checking sheepstack's own skills still fit together | `skill-graph` |
| Before following a pack file or starting subagents | `budget` (the other skills point to it) |
| Opening a slash-only pack skill by path | `pack-lookup` (the other skills point to it) |

## Packs

| Pack | Upstream | Used for |
|---|---|---|
| `ponytail` | [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail) | smallest-change coding, `ponytail-review` |
| `pstack` | [cursor/plugins](https://github.com/cursor/plugins) `harness/pstack/claude-code` | playbooks, principles, verification skills |
| `thermos` | [cursor/plugins](https://github.com/cursor/plugins) `thermos` | deep branch audits, on request only |
| `egm` | [google/elephant-goldfish-model](https://github.com/google/elephant-goldfish-model) | `deep-plan`'s author and cold reviewers |
| `unslop` | [heydamir/unslop](https://github.com/heydamir/unslop) | `ui-design` (UI, not pstack's prose `unslop`) |
| `game-studio` | [openai/plugins](https://github.com/openai/plugins) `plugins/game-studio` | read by path by `art-paint`; not installed |
| `gamedev` | [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | read by path by the art skills; not installed |

pstack, egm and thermos skills are slash-only, so an agent can't call them as tools. sheepstack skills name them as a slash command or read them by path through `pack-lookup`. `packs.lock.json` records the upstream commit `pack-scout` last vetted. If an upstream change breaks a caller, pin that pack with `"sha"` in its marketplace source until the fix lands.

## Fences

A good corgi nips at heels. sheepstack is opinionated, so know these before you adopt it:

- **Ship guard.** A hook that refuses to mark a PR ready or merge it without a `verify:` line per ticket, refuses `Skills used:` claims the session never ran, keeps `verify` in subagents on a tier picked for each check, and keeps merges on T3. PRs open as drafts. `SHEEPSTACK_GUARD=off` turns it off. See [hooks/README.md](hooks/README.md).
- **Independent review.** Every PR that merges itself needs passing verification (skipped is fine for docs no agent follows), green CI with at least one check and a passing review from a vendor that neither built nor fixed it, all on the commit being merged.
- **Model table.** `dispatch` holds the only list of model names, tiers and effort levels.

## Prove tests in CI

An agent's word that its test failed before the fix is a claim. `actions/fail-to-pass` makes CI check it, the way SWE-bench grades fixes: each test file a PR adds or changes runs on the base branch's code and on the PR. The check is green only when at least one fails on the base and passes on the PR. A test that passes either way doesn't test the change. Add one step to any repo's pull-request CI, after checkout:

```yaml
- uses: zih001/sheepstack/actions/fail-to-pass@main
  with:
    run: <command that runs one test file, named by $F2P_FILE>
```

`tests:` sets which changed paths count as tests, and `base:` the base for anything but a default pull-request checkout (see `action.yml`). A PR that changes no code outside its tests passes with a note, even if it also changes docs. One that changes code with no test goes red unless its body has a `no-test: <reason>` line, which sheepstack's `review` has another model judge; add `edited` to the workflow's `pull_request` types so adding that line reruns the check. Tests written inside source files (such as Rust's `#[cfg(test)]`) can't be split from the code, so the check can't see them. sheepstack's own CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) uses it.

## Cap comments in CI

Agents pad code with essays, assumptions and decisions nobody made. `actions/comment-cap` fails a PR that adds a code comment longer than one line or 120 characters, so a comment can only be the one-line why the code can't show. It reads only the PR's added lines, so old comments never block. Tool pragmas (`noqa`, `eslint-disable`), license headers, `shortcut:` debt notes, lone links and API doc comments (`///`, `/** */`) pass. Markdown and other prose files aren't checked. Add one step to any repo's pull-request CI, after checkout:

```yaml
- uses: zih001/sheepstack/actions/comment-cap@main
```

`max:` changes the 120 and `base:` sets the base outside a default pull-request checkout. `review` runs pstack's `no-comments` (through `trim-prose`) for the short comments a script can't judge.

## Fork it

1. Fork the repo. `setup.py` installs from your clone's `origin`, so a fork installs itself; put your fork in place of `zih001/sheepstack` in the install lines.
2. Set `owner.name` in `.claude-plugin/marketplace.json` to yours.
3. Make the opinions yours: edit the model table in `skills/dispatch/SKILL.md` and the limits in `skills/budget/SKILL.md`. To turn the ship guard off, set `SHEEPSTACK_GUARD=off` ([hooks/README.md](hooks/README.md)). To remove it, delete `hooks/` and the `hooks` lines in both `plugin.json` files; `review`'s skill receipt then has no log to read.
4. Bump `version` in `.claude-plugin/plugin.json` and `.codex-plugin/plugin.json` on every skill change. Installed copies update only when it changes.
5. Keep skills project-neutral, a page or less each. [AGENTS.md](AGENTS.md) has the rules and `python3 skills/skill-graph/graph.py` checks what a script can.

Tests: every `test_*` file runs on its own (`node`, `bash`, or `uv run` for Python); CI runs them all on every PR. Trigger evals: [evals/README.md](evals/README.md). Scheduled tasks the skills own: [schedules.md](schedules.md).

## License

MIT. See [LICENSE](LICENSE). The packs keep their own licenses upstream.
