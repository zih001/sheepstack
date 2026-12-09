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
print("ok")
