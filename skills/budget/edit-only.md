# Worker caps

Start the worker on its machine with `node <sheepstack>/skills/budget/edit-only.js watch --clone <clone> -- <worker command>`. This tees JSON events without relying on hooks. A worker started as a separate agent session bypasses the caps.

The defaults are 20 points of the account’s 5-hour window, 5M input tokens and 60 shell commands. Override them with `--points`, `--tokens` and `--commands` before `--`. Passing a cap stops the process tree, writes the reason to `scratch/worker-stopped` and returns 124, even if the final log read first reveals the excess.

Sending SIGINT, SIGTERM or SIGHUP to `watch` also stops the worker and returns 124. The stop note keeps the signal as the reason even if the final read reveals a cap was exceeded. Counts cover only the work reported up to shutdown.

Wait for `watch` to exit, then read the clone’s `scratch/worker-usage.json`. Each run replaces the previous record and stop note. Use one clone per concurrent worker.

- `tokens`, `points` and `commands` are numbers or the string `"not measured"`. The `measured` array lists the numeric fields, including measured zeros.
- `reports` counts Codex session token reports, falling back to completed turns when the log has none. For Claude it counts distinct assistant messages with usage.
- `cap` names the first limit exceeded, or is `null`.

For Codex, `watch` polls the session log every 10 seconds and reads it again at exit. It sums increases in cumulative input, keeping earlier usage across resets and using individual counts when totals are absent. Only when the log has no samples does it sum `turn.completed` input counts, which already include cached input. Zero-only input means `"not measured"`. Points sum increases across at least two account readings, so parallel workers share them. Event and log names were checked on Codex 0.180.0 (2026-12-30).

Claude’s `stream-json` reports input and cache tokens and Bash calls. Points are unavailable. We couldn’t verify `agy` events against a real run, so its caps may not apply. Counts without matching events remain `"not measured"`.

Run `node skills/budget/test_edit_only.js` to check the watcher.
