#!/usr/bin/env python3
"""Self-check for board.py. Run: python3 skills/storyboard/test_board.py"""
import json, sys, tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import board

with tempfile.TemporaryDirectory() as tmp:
    t = Path(tmp)
    (t / "cast.html").write_text('<div data-at="0-1" data-component="pile" data-state="full"></div><p data-at="1" data-component="card" data-state="landing"><i data-at=x>'
                                 '<section data-at="0"><br><img src="x.png" /></em><b data-at="1" data-component="ghost" data-state="in"></b></section>')
    (t / "flow.json").write_text(json.dumps({"flow": "cast", "frames": [
        {"caption": "Quiet <table>", "components": {"pile": "full"}},
        {"caption": "It lands", "components": {"pile": "full", "card": "resolved", "ghost": "in"}}]}))
    for n in ("cast-light-0.png", "cast-dark-0.png", "cast-light-1.png", "sheet-pile-light-0.png"):
        (t / n).write_bytes(b"")
    w = board.build(t / "flow.json", t / "cast.html", t)
    assert w == ["frame 1: the page does not show card as resolved", "frame 1: the page does not show ghost as in", "frame 1: missing cast-dark-1.png"], w
    page = (t / "board.html").read_text()
    assert "Quiet &lt;table&gt;" in page and '<a href="sheet-pile-light-0.png">pile: full</a>' in page and "<span>card: resolved</span>" in page
print("test_board: ok")
