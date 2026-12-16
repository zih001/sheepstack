---
name: gemini-worker
description: "A step of dispatch, not an entry point. Starts a Gemini worker on a ticket with the Antigravity CLI in a plain clone with the owner's subscription, then has the lead commit, push and open the PR for the edits it leaves."
---

# gemini-worker

**Parked since 2026-12-16.** Google blocks Gemini models through `agy` from the worker machine's location (agy logs `Detected location: IR`), so `dispatch` sends Gemini picks to Codex. The one exception is a run on the owner's own laptop, if `agy` reaches Gemini there.

A Gemini worker only edits. The lead that started it commits, pushes and opens the PR. The kickoff and its `Model:` line come from `dispatch`.

1. **Start it.** On a machine where the Antigravity CLI (`agy`) is signed in with the owner's subscription (through a Remote Control session there when you can't run commands yourself), make the plain clone and kickoff file the way `codex-worker` step 1 does, with the same ending. Only ever call `agy` itself: never use its sign-in from any other tool, which the subscription's terms forbid. The sandbox sees only the clone, so copy every file the kickoff names or leads to into the clone's `scratch/` and point the kickoff there: each skill folder (the worker brief and its playbooks, sheepstack's `budget` and the path skill, each pack skill) to `scratch/<plugin>/skills/<skill>/` (that path is what step 2's grep finds), and any other input, such as a saved spec, beside them. Tell it which search tools exist (`grep`; `rg` may be missing). `agy` has no `-C`, so start it from inside the clone, in a terminal that outlives the session (such as tmux):
   `agy -p "$(cat scratch/kickoff.md)" --model <model>-<effort> --mode accept-edits --sandbox --dangerously-skip-permissions --output-format stream-json > scratch/agy-events.jsonl; echo $? > scratch/worker-exit`
   Effort is part of the model name (`<model>-<effort>`, from the cell in `dispatch`). The events file logs every command and file read: it is the only proof of which pack skills the worker read. Then wait for it as a background command your harness tells you about when it exits: `until [ -e <clone>/scratch/worker-exit ]; do sleep 60; done` (rerun it if it times out; with no such harness, run it in the foreground in chunks under the command timeout). Through Remote Control, that session waits and then replies. When it returns, read `git -C <clone> status --short` and `git -C <clone> diff`.
2. **Ship it.** Follow `codex-worker` step 2, with `scratch/agy-events.jsonl` as the log the pack-skill grep reads.

3. **Location or eligibility error** (such as `User location is not supported`). Don't retry. Read agy's own logs first: `grep -rh "Detected location:" ~/.gemini/antigravity-cli/log | tail -n 3`. Make at most one tiny test call a day. Never point agy at another endpoint (`CLOUD_CODE_URL`), call Google's API with the account's token, or loop retries: each can get the IP or the account flagged. Tell the owner, and pick Codex as `dispatch` does while Gemini is parked.
4. **Re-enable check.** Once a day at most, on the blocked machine, run one tiny call: `agy -p "Reply OK" --model <T2 Gemini model>-<effort>` from an empty folder. If it answers and the newest `Detected location:` log line no longer names a blocked country, ask the owner; with their ok, remove the parked lines here and in `dispatch`.

Reply with the clone's path, what the worker changed, and the PR link once it is open.
