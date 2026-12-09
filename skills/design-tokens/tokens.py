#!/usr/bin/env python3
"""Build design tokens from a DESIGN.md brief, one file per mode. Needs npx (Node).

  tokens.py build <folder>   DESIGN.md (+ DESIGN.dark.md) -> tokens.json, tokens.dark.json (W3C DTCG), tokens.css

Prints the tool's lint findings and any token that only one mode defines. Warnings, never a gate.
"""
import json, re, subprocess, sys
from pathlib import Path

TOOL = ["npx", "-y", "@google/design.md@0.4.0"]  # alpha format: bump the pin on purpose, then rerun the self-check


def tool(*args):
    run = subprocess.run(TOOL + list(args), capture_output=True, text=True)  # lint exits 1 on errors: we only warn
    # no output means the tool did not run (no npx, no network): stop before an empty file replaces a good one
    return run.stdout if run.stdout.strip() else sys.exit(f"{' '.join(TOOL)} {args[0]} printed nothing: {run.stderr.strip()[:300]}")


def merge_css(light, dark):
    """Light stays on :root, dark moves under [data-mode="dark"]. Returns the CSS and the names only one mode has."""
    names = lambda css: set(re.findall(r"^\s*(--[\w-]+):", css, re.M))
    odd = sorted(names(light) ^ names(dark)) if dark else []
    return light + (dark.replace(":root", '[data-mode="dark"]', 1) if dark else ""), odd


def build(folder):
    css, warn = {}, []
    for mode, name in (("light", "DESIGN.md"), ("dark", "DESIGN.dark.md")):
        src = folder / name
        if not src.exists():
            continue
        for f in json.loads(tool("lint", str(src)) or "{}").get("findings", []):
            if f.get("severity") != "info":
                warn.append(f"{name}: {f.get('rule')}: {f.get('message')}")
        (folder / ("tokens.json" if mode == "light" else "tokens.dark.json")).write_text(tool("export", "--format", "dtcg", str(src)), encoding="utf-8")
        css[mode] = tool("export", "--format", "css-vars", str(src))
    if "light" not in css:
        sys.exit(f"no DESIGN.md in {folder}")
    text, odd = merge_css(css["light"], css.get("dark", ""))
    (folder / "tokens.css").write_text(text, encoding="utf-8")
    warn += [f"{n}: defined in one mode only" for n in odd]
    print("\n".join("warn  " + w for w in warn) or "ok    references resolve, contrast passes, both modes define the same tokens")
    return warn


if __name__ == "__main__":
    if len(sys.argv) != 3 or sys.argv[1] != "build":
        sys.exit(__doc__)
    build(Path(sys.argv[2]))
