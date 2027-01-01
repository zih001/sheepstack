# sheepstack

Generic agentic-workflow skills. Keep every file project-neutral: no product names, repo names, paths or ports from any one project. A skill that needs project facts says "read the project's `AGENTS.md`" (or a named doc such as `verify/README.md`) and stops there.

Each skill is a page or less (`skills/skill-graph/graph.py` checks the size and the other rules a script can), draws on at most two packs, and never copies their text. The packs (ponytail, pstack, thermos, egm, unslop) come live from upstream through `.claude-plugin/marketplace.json` (Claude Code) and `.agents/plugins/marketplace.json` (Codex). game-studio and gamedev are read by path and never installed, so they live in `packs.tracked.json` instead, where `pack-scout` and `pack-lookup` find them and no plugin catalog offers them.

## Merge rule

No PR here merges itself: every one changes how agents work or what CI runs. A finished PR is marked ready, and the owner merges it or says that this PR may merge.

## Risky paths

`hooks/`, `actions/` and `.github/`: other repos and machines run them.

## The skill tree

An agent enters at one entry skill per problem (a row in the README's "Which skill when" table, with a trigger eval) and walks down. A skill that only serves one entry skill opens its description with "A step of <entry>, not an entry point." and gets no README row and no eval. `graph.py` checks this.

## Budget

The `budget` skill holds the one set of limits (effort, models, subagent caps). It lives in `skills/` so copy installs get it too. Every skill that follows a pack file points to it in one line. Don't restate the limits in a skill.

## Every harness

Skills are plain `skills/<name>/SKILL.md` folders, so any harness that reads SKILL.md can load them. One copy serves all: `.claude-plugin/` for Claude Code, `.codex-plugin/` and `.agents/plugins/marketplace.json` for Codex. Inside a skill:
- Name the exact pack skill you call, with its plugin and the call for each harness: `/ponytail:ponytail-review` in Claude Code, `$ponytail:ponytail-review` in Codex.
- pstack, egm and thermos skills are slash-only: a model can't call them as tools. Tell the agent to read the skill's `SKILL.md` by path (the `pack-lookup` skill finds it) and follow it in the same thread.
- Quote every `description:` value in double quotes. An unquoted ": " breaks Claude Code's YAML parse and silently drops the skill (Codex tolerates it, and `claude plugin validate` doesn't catch it).
- Use no harness-only tool names. Say "a fresh subagent with read-only tools", not a tool's name.
- When a pack may be missing in some harness (pstack and thermos ship no Codex manifest), `pack-lookup` reads it from its upstream repo in the marketplace. Don't repeat GitHub paths in a skill.
