#!/usr/bin/env python3
"""Cheap pre-check for pack-scout: did any pack change since the last scout?

Reads the packs from .claude-plugin/marketplace.json and packs.tracked.json, and the baseline from the
pinned commits in packs.lock.json. Clones each pack without file contents and
checks for commits under the pack's path since its baseline. No model needed.
Prints one line per changed pack, or NO CHANGE. Run from a sheepstack checkout.
"""
import json, re, subprocess, sys, tempfile
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
plugins = json.loads((root / ".claude-plugin/marketplace.json").read_text())["plugins"]
codex = root / ".agents/plugins/marketplace.json"
drift = ""
if codex.exists():
    names = {p["name"] for p in json.loads(codex.read_text())["plugins"]}
    if names != {p["name"] for p in plugins}:
        drift = f"marketplace drift: Claude and Codex lists differ: {sorted(names ^ {p['name'] for p in plugins})}"
tracked = root / "packs.tracked.json"  # read-by-path packs, kept out of the marketplace
if tracked.exists():
    plugins += json.loads(tracked.read_text())["plugins"]
lock = root / "packs.lock.json"
if not lock.exists():
    sys.exit("NO BASELINE: run pack-scout by hand once to write packs.lock.json")
base = json.loads(lock.read_text())["packs"]

changed = [drift] if drift else []
with tempfile.TemporaryDirectory() as tmp:
    for p in plugins:
        src = p["source"]
        if isinstance(src, str):
            continue  # sheepstack itself
        repo = src.get("repo") or src.get("url")
        url = repo if "://" in repo else f"https://github.com/{repo}"
        path = src.get("path", ".")
        dest = Path(tmp) / re.sub(r"\W", "_", url)
        if not dest.exists():
            subprocess.run(["git", "clone", "-q", "--filter=blob:none", "--no-checkout", url, str(dest)], check=True)
        git = lambda *a: subprocess.run(["git", "-C", str(dest), *a], capture_output=True, text=True).stdout.strip()
        head = git("log", "-1", "--format=%h", "--abbrev=12", "--", path)
        if p["name"] not in base:
            changed.append(f"{p['name']}: new pack, head {head}")
        else:
            r = subprocess.run(["git", "-C", str(dest), "log", "--oneline", f"{base[p['name']]}..HEAD", "--", path], capture_output=True, text=True)
            if r.returncode:  # force-pushed upstream, or a bad pin: never report it as no change
                changed.append(f"{p['name']}: BASELINE MISSING {base[p['name']]}, head {head}")
            elif r.stdout.strip():
                changed.append(f"{p['name']}: {base[p['name']]}..{head}")

print("\n".join(changed) or "NO CHANGE")
