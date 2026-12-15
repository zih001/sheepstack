---
name: codex-worker
description: "A step of dispatch, not an entry point. Starts a Codex worker on a ticket in a plain clone with the owner's subscription, then has the lead commit, push and open the PR for the edits it leaves."
---

# codex-worker

A Codex worker only edits. The lead that started it commits, pushes and opens the PR. A planner's kickoff is `deep-plan` on the issue, saved to `scratch/issue.md`, ending "Write the plan to scratch/plan.md and edit nothing else." instead; when it returns, the lead pastes that file into the issue, skips step 2 below, and goes on with `deep-plan`'s Check pass. The kickoff and its `Model:` line come from `dispatch`.

1. **Start it.** On a machine where Codex is logged in with the owner's subscription, never an API key (through a Remote Control session there when you can't run commands yourself), give the ticket a plain clone, not a worktree. `git clone -b <default branch> <remote url> ../<repo>.wt/<branch>`, then `git -C ../<repo>.wt/<branch> switch -c <branch>`. Write the kickoff to a file in its `scratch/`, ending with "Stop once your edits are done and the repo's fast checks pass. Leave the work uncommitted in this clone: no commit, push or PR. The lead ships it." Run it in a terminal that outlives the session (such as tmux):
   `codex exec -C <clone> -m <model> -c model_reasoning_effort=<effort> -s workspace-write -c sandbox_workspace_write.network_access=true -c approval_policy=never --json - < <kickoff file> > <clone>/scratch/codex-events.jsonl; echo $? > <clone>/scratch/worker-exit`
   The `-` keeps backticks and `$` as text; the network line lets its checks fetch packages. `--json` keeps a log of every command the worker ran: it is the only proof of which pack skills it read. Then wait for it as a background command your harness tells you about when it exits: `until [ -e <clone>/scratch/worker-exit ]; do sleep 60; done` (rerun it if it times out; with no such harness, run it in the foreground in chunks under the command timeout). Through Remote Control, that session waits and then replies. When it returns, read `git -C <clone> status --short` and `git -C <clone> diff`.
2. **Ship it.** Before the PR names a pack skill as read by the worker, `grep -cE '<plugin>/([^/]+/)?skills/<skill>/SKILL\.md' <clone>/scratch/codex-events.jsonl` must find it. Otherwise write it as skipped. From the clone: commit (when the path was `bugfix`, stage and commit the test files first, then the fix), push, open the PR with `ship-pr` steps 3 and 4, and wait for CI (`gh pr checks <n> --watch --interval 60`: it polls GraphQL, whose points every session shares). Fix a red check and push again, at most twice, then say what's still red in the PR body. Then run `verify` (`/sheepstack:verify`, Codex `$sheepstack:verify`), then `review` step 6, which ends in `ship-pr` step 5. Once its PR merges, `prune`'s daily hook deletes the clone.

Reply with the clone's path, what the worker changed, and the PR link once it is open.
