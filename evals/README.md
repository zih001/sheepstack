# evals

Trigger-only cases for `claude plugin eval`: each checks that a plain request picks the right sheepstack skill, which also catches a skill that stopped loading. They use free graders (`tool_used`), so a run costs only the agent turns. The SKILL.md files are shared with Codex, so a description fix found here helps there too.

One case per entry skill, as `evals/<skill>/case.yaml` (the tool needs a folder per case): `ticket`, `board`, `build-order`, `follow-ups`, `dispatch`, `feature`, `bugfix`, `game-art`, `mock-up`, `reuse-first`, `storyboard`, `review`, `pause` and `repo-size`. People ask for these in plain words, and a silent miss skips the whole chain behind them. The other 22 skills get no case, because other skills call them by name, or the owner runs them by name (`pack-scout`, `skill-graph`). Add a case only for a new entry skill, and delete it with its skill.

Run from the sheepstack root, when a skill or a pack changes (`skill-graph` step 2). Never a PR gate.

```
claude plugin eval . --tag trigger --runs 1 --ablation none --no-publish --max-cost-usd 1
```

A failing case means the description doesn't match how people ask. Reword the description (Anthropic's `skill-creator` has guidance), then re-run that one case with `--case <skill>`.
