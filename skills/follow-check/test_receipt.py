#!/usr/bin/env python3
"""Self-check for receipt.py: python3 skills/follow-check/test_receipt.py"""
import os, sys, tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import receipt

with tempfile.TemporaryDirectory() as tmp:
    log = Path(tmp) / "sess-1"
    log.write_text("review\nponytail-review\nreview\nread /x/pstack/1.0/skills/poteto-mode/SKILL.md\n\n")
    out = receipt.receipt(log)
    assert "session sess-1" in out and "ran:  review, ponytail-review\n" in out, out  # in order, each once
    assert "read: /x/pstack/1.0/skills/poteto-mode/SKILL.md" in out, out
    log.write_text("")
    assert "ran:  none" in receipt.receipt(log) and "read: none" in receipt.receipt(log)
    os.environ["CLAUDE_PLUGIN_DATA"] = tmp  # the guard's own setting wins
    import importlib; importlib.reload(receipt)
    (Path(tmp) / "sheepstack-skill-log").mkdir(); (Path(tmp) / "sheepstack-skill-log" / "sess-2").write_text("review\n")
    assert receipt.newest().name == "sess-2", receipt.newest()
    # CLAUDE_CONFIG_DIR replaces ~/.claude, even when a log there is newer
    for root, name, mtime in (("config", "mine", 1000), ("home/.claude", "other", 2000)):
        f = Path(tmp) / root / "plugins/data/p/sheepstack-skill-log" / name
        f.parent.mkdir(parents=True); f.write_text("review\n"); os.utime(f, (mtime, mtime))
    del os.environ["CLAUDE_PLUGIN_DATA"]
    os.environ["HOME"] = os.environ["USERPROFILE"] = str(Path(tmp) / "home")
    os.environ["CLAUDE_CONFIG_DIR"] = str(Path(tmp) / "config")
    tempfile.tempdir = str(Path(tmp) / "empty")  # no real logs from the temp folder
    importlib.reload(receipt)
    assert receipt.newest().name == "mine", receipt.newest()
    tempfile.tempdir = None
print("ok")
