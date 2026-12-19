#!/usr/bin/env python3
"""Map how sheepstack's skills connect. No model needed. Run from a sheepstack checkout.

Prints, per skill: the sheepstack skills it calls, the ones that call it, and the pack
skills it names. Then lists skills nothing calls and lines repeated across skills.
"""
import json, re, sys
from collections import defaultdict
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
skills = {p.parent.name: p.read_text() for p in sorted((root / "skills").glob("*/SKILL.md"))}
body = {n: t.split("---", 2)[-1] for n, t in skills.items()}  # skip frontmatter
calls, called_by = defaultdict(set), defaultdict(set)
for n, t in body.items():
    for m in skills:
        if m != n and re.search(rf"`(/sheepstack:|\$sheepstack:)?{re.escape(m)}`|\.\./{re.escape(m)}/", t):
            calls[n].add(m)
            called_by[m].add(n)
# catches `/plugin:skill` calls, "pstack's `name`" mentions and playbook paths; a bare `name` with no pack before it is missed.
PACKS = "|".join(json.loads((root / "packs.lock.json").read_text())["packs"])  # one list of packs: pack-scout's lock
pack = {n: sorted(set(re.findall(rf"[/$]({PACKS}):([\w-]+)", t))
                  | set(re.findall(rf"\b({PACKS})'s `([\w.-]+)`", t))
                  | {("pstack", f) for f in re.findall(r"playbooks/([\w-]+)\.md", t)}) for n, t in body.items()}

evals = root / "evals"
stale = [d.name for d in evals.iterdir() if (d / "case.yaml").exists() and d.name not in skills] if evals.exists() else []
if stale:
    print("Eval cases for skills that don't exist:", ", ".join(stale))
readme = (root / "README.md").read_text() if (root / "README.md").exists() else ""
table = re.findall(r"^\|[^|]*\| `([\w-]+)`", readme, re.M)
missing = [s for s in table if s not in skills]
if missing:
    print("README names skills that don't exist:", ", ".join(missing))
for n in skills:
    print(f"{n}\n  calls: {', '.join(sorted(calls[n])) or '-'}\n  called by: {', '.join(sorted(called_by[n])) or '-'}"
          f"\n  packs: {', '.join(f'{p}:{s}' for p, s in pack[n]) or '-'}")
# Pack skills no sheepstack skill names, from installed packs (pack-lookup's places) or pack-lookup's scratch copies.
# shortcut: unions every installed version, so a skill upstream removed can linger; pack-scout judges the list.
home = Path.home()
found = defaultdict(set)
for pk in PACKS.split("|"):
    for g in (f".claude/plugins/cache/*/{pk}/*/skills/*/SKILL.md", f".claude/plugins/synced/*/{pk}/skills/*/SKILL.md",
              f".codex/plugins/cache/*/{pk}/*/skills/*/SKILL.md"):
        found[pk] |= {s.parent.name for s in home.glob(g)}
    found[pk] |= {s.parent.name for s in root.glob(f"scratch/{pk}/skills/*/SKILL.md")}
text = "\n".join(body.values())
unnamed = [f"{pk}:{s}" for pk in sorted(found) for s in sorted(found[pk])
           if not s.startswith("principle-") and not re.search(rf"[`:/]{re.escape(s)}[`/]", text)]
print("\nPack skills no step names:", ", ".join(unnamed) if unnamed else "-" if found else "- (no packs installed here)")

print("\nNo caller (entry points or orphans):", ", ".join(
    f"{n}{'' if f'`{n}`' in readme else ' (not in README)'}" for n in skills if not called_by[n]) or "-")

# AGENTS.md rules a script can check. Warnings only, never a gate.
MAX_WORDS = 750  # "a page or less"
breaks = [f"{n}: {len(body[n].split())} words, over {MAX_WORDS}" for n in skills if len(body[n].split()) > MAX_WORDS]
breaks += [f"{n}: {len({p for p, _ in pack[n]})} packs, over 2" for n in skills if len({p for p, _ in pack[n]}) > 2]
breaks += [f"{n}: description not in double quotes" for n, t in skills.items() if not re.search(r'^description: "', t, re.M)]
breaks += [f"{n}: names a pack skill but has no Budget: line" for n in skills if pack[n] and not re.search(r"^Budget:", body[n], re.M)]
# The skill tree: a step skill is reached only from its entry skill and is never offered as an entry point.
step_of = {n: m.group(1) for n, t in skills.items() if (m := re.search(r'^description: "A step of ([\w-]+), not an entry point', t, re.M))}
for n, up in step_of.items():
    if n not in calls[up]:
        breaks.append(f"{n}: says it is a step of {up}, but {up} never calls it")
    if n in table or (evals / n / "case.yaml").exists():
        breaks.append(f"{n}: a step skill with a README row or a trigger eval")
    if outside := sorted(c for c in called_by[n] if c != up and step_of.get(c) != up):
        breaks.append(f"{n}: a step of {up}, but also called by {', '.join(outside)}")
print("\nRule breaks:" if breaks else "\nRule breaks: -")
for b in breaks:
    print("  " + b)

seen = defaultdict(set)
for n, t in body.items():
    for line in t.splitlines():
        if len(line.strip()) > 60 and not line.startswith("Budget:"):  # the Budget line is required
            seen[line.strip()].add(n)
dups = {l: s for l, s in seen.items() if len(s) > 1}
print("\nRepeated lines:" if dups else "\nRepeated lines: -")
for l, s in dups.items():
    print(f"  {len(s)}x ({', '.join(sorted(s))}): {l[:100]}")

# One job each: description pairs that share most of their words may overlap.
STOP = set("a an and the to of or for in on it its is be by with from as at that this when use before after any one each run runs".split())
words = {n: set(re.findall(r"[a-z]{3,}", re.search(r'description:\s*"([^"]*)"', t).group(1).lower())) - STOP
         for n, t in skills.items() if re.search(r'description:\s*"', t)}
names = sorted(words)
similar = [(round(len(words[x] & words[y]) / len(words[x] | words[y]), 2), x, y)
           for i, x in enumerate(names) for y in names[i + 1:] if words[x] | words[y]]
similar = sorted((s for s in similar if s[0] >= 0.25), reverse=True)
print("\nSimilar descriptions (check for one job each):" if similar else "\nSimilar descriptions: -")
for s, x, y in similar:
    print(f"  {s:.2f} {x} / {y}")
