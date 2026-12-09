#!/usr/bin/env python3
"""Self-check for tokens.py's CSS merge (no network). Run: python3 skills/design-tokens/test_tokens.py"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import tokens

light = ":root {\n  --color-text: #222;\n  --rounded-panel: 10px;\n}\n"
dark = ":root {\n  --color-text: #eee;\n  --color-glow: #fff;\n}\n"
css, odd = tokens.merge_css(light, dark)
assert css.index(":root") < css.index('[data-mode="dark"]') and css.count(":root") == 1, css
assert odd == ["--color-glow", "--rounded-panel"], odd
assert tokens.merge_css(light, "") == (light, [])
tokens.TOOL = ["false"]  # a tool that prints nothing must stop the build, not write empty files
try:
    tokens.tool("lint", "x")
    raise AssertionError("an empty tool run did not stop")
except SystemExit as e:
    assert "printed nothing" in str(e)
print("test_tokens: ok")
