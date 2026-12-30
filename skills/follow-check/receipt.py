#!/usr/bin/env python3
"""Print what sheepstack's ship guard logged for this session: skills invoked or typed, and SKILL.md files read.

  receipt.py [log file]   with no file, the newest log under the guard's log folders

Claude Code only: Codex has no skill log (codex-worker keeps its own event log). No model, no dependencies.
"""
import os, sys, tempfile, time
from pathlib import Path

# the guard writes to $CLAUDE_PLUGIN_DATA/sheepstack-skill-log, or the temp folder when that is unset
DIRS = [Path(os.environ.get("CLAUDE_PLUGIN_DATA") or tempfile.gettempdir()) / "sheepstack-skill-log",
        *Path(os.environ.get("CLAUDE_CONFIG_DIR") or Path.home() / ".claude").glob("plugins/data/*/sheepstack-skill-log")]


def newest():
    # shortcut: the newest log is this session's only while no other session on this machine logs at the same time; the file name is the session id, so say which one was read
    logs = [f for d in DIRS if d.is_dir() for f in d.iterdir() if f.is_file()]
    return max(logs, key=lambda f: f.stat().st_mtime, default=None)


def receipt(log):
    lines = [l for l in log.read_text(encoding="utf-8").splitlines() if l]
    ran = list(dict.fromkeys(l for l in lines if not l.startswith("read ")))
    read = list(dict.fromkeys(l[5:] for l in lines if l.startswith("read ")))
    age = int(time.time() - log.stat().st_mtime) // 60
    return "\n".join([f"Receipt from the ship guard's log, session {log.name} (last entry {age} min ago):",
                      "  ran:  " + (", ".join(ran) or "none"),
                      *(["  read: " + p for p in read] or ["  read: none"])])


if __name__ == "__main__":
    log = Path(sys.argv[1]) if len(sys.argv) > 1 else newest()
    if not log or not log.is_file():
        sys.exit("No skill log found: the ship guard is not installed here (or this is Codex), so there is no receipt.")
    print(receipt(log))
