#!/usr/bin/env python3
"""graph.py flags each AGENTS.md rule break it checks. Run: python3 skills/skill-graph/test_graph.py"""
import os, subprocess, sys, tempfile
from pathlib import Path

here = Path(__file__).parent
with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    (root / "packs.lock.json").write_text('{"packs": {"ponytail": "", "pstack": "", "thermos": "", "egm": ""}}')
    def skill(name, desc, body):
        (root / "skills" / name).mkdir(parents=True)
        (root / "skills" / name / "SKILL.md").write_text(f"---\nname: {name}\ndescription: {desc}\n---\n\n{body}\n")
    skill("ok", '"Use for ok."', "Budget: read `budget`.\n\nFollow pstack's `tdd`.")
    skill("long", '"Use for long."', "word " * 751)
    skill("bare", "Use for bare.", "Plain.")
    skill("nobudget", '"Use for nobudget."', "Follow pstack's `tdd`.")
    skill("packs", '"Use for packs."', "Budget: x.\n\n`/ponytail:a` `/thermos:b` `/egm:c`")
    skill("entry", '"Use for entry."', "Run `leaf`.")
    skill("leaf", '"A step of entry, not an entry point. Does one step."', "Plain.")
    skill("lost", '"A step of entry, not an entry point. Nothing calls it."', "Plain.")
    skill("nosy", '"Use for nosy."', "Run `leaf`.")
    for s in ("tdd", "sharpen", "principle-x"):
        (root / "scratch" / "pstack" / "skills" / s).mkdir(parents=True)
        (root / "scratch" / "pstack" / "skills" / s / "SKILL.md").write_text("x")
    env = {**os.environ, "HOME": tmp, "USERPROFILE": tmp}  # no installed packs: only the scratch copies count
    out = subprocess.run([sys.executable, str(here / "graph.py"), tmp], capture_output=True, text=True, check=True, env=env).stdout
    assert "Pack skills no step names: pstack:sharpen\n" in out, out
    breaks = out.split("Rule breaks:")[1].split("\n\n")[0]
    for want in ["long: 751 words", "bare: description not in double quotes", "nobudget: names a pack skill", "packs: 3 packs",
                 "lost: says it is a step of entry, but entry never calls it", "leaf: a step of entry, but also called by nosy"]:
        assert want in breaks, f"missing {want!r} in:\n{breaks}"
    assert "ok:" not in breaks, breaks
print("test_graph: ok")
