#!/usr/bin/env python3
# /// script
# requires-python = ">=3.10"
# dependencies = ["Pillow>=10,<14"]
# ///
"""Self-check for mockup.py: the token check and the GIF join (no browser). Run: uv run skills/mock-up/test_mockup.py"""
import sys, tempfile
from pathlib import Path
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
import mockup

with tempfile.TemporaryDirectory() as tmp:
    t = Path(tmp)
    assert mockup.check(Path(__file__).parent / "page.html") == [], "the starter page must pass its own check"
    (t / "bad.html").write_text('<p style="color:#ff0000;background:url(x.png) rgb(1, 2, 3)"><img src="y.png">&#8217;<!-- #fff is fine in a comment -->')
    w = "\n".join(mockup.check(t / "bad.html"))
    for want in ("#ff0000", "rgb(1, 2, 3)", "url(x.png)", '<img src="y.png">'):
        assert want in w, f"missing {want}\n{w}"
    assert "#fff" not in w and "#8217" not in w, w
    frames = []
    for i, c in enumerate(("red", "blue")):
        Image.new("RGB", (8, 8), c).save(t / f"{i}.png"); frames.append(t / f"{i}.png")
    mockup.gif(t / "o.gif", frames, 100)
    assert Image.open(t / "o.gif").n_frames == 2
print("test_mockup: ok")
