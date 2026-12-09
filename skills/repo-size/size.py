#!/usr/bin/env python3
"""Measure a git repo's size and what grew it. No model, read-only. Run in the repo's checkout.

usage: size.py [--last "<repo-size: marker line>"] [--history-kb N]

Prints a markdown report whose first line is the marker the next run reads back.
--history-kb is the repo's size on the host (GitHub: `gh api repos/{owner}/{repo} --jq .size`);
without it, history is measured locally, which only works in a full, non-partial clone.
"""
import argparse, datetime, re, subprocess

def git(*a, check=True):
    return subprocess.run(["git", *a], capture_output=True, text=True, encoding="utf-8", check=check).stdout.strip()

def human(n):
    for unit in ("B", "KB", "MB", "GB"):
        if abs(n) < 1024 or unit == "GB":
            return f"{n:.0f} {unit}" if unit == "B" else f"{n:.1f} {unit}"
        n /= 1024

def delta(now, before):
    if before is None or now is None:
        return "first run"
    pct = f" ({(now - before) / before * 100:+.1f}%)" if before else ""
    return f"{'+' if now >= before else '-'}{human(abs(now - before))}{pct}"

ap = argparse.ArgumentParser()
ap.add_argument("--last", default="")
ap.add_argument("--history-kb", type=int)
a = ap.parse_args()
MAX_FILE_MB, MAX_GROWTH_PCT, MIN_GROWTH_MB = 1, 10, 5  # flag limits; the MB floor stops tiny repos flagging on a few KB

prev = dict(re.findall(r"(\w+)=(\S+)", a.last.split("repo-size:", 1)[-1])) if "repo-size:" in a.last else {}
head = git("rev-parse", "HEAD")
sizes = {}  # path -> bytes, for every file in HEAD (what a --depth 1 clone checks out)
for line in git("ls-tree", "-r", "-l", "-z", "HEAD").split("\0"):  # -z: raw paths, git quotes non-ASCII ones otherwise
    if not line:
        continue
    meta, path = line.split("\t", 1)
    if meta.split()[1] == "blob":
        sizes[path] = int(meta.split()[3])
tree = sum(sizes.values())

history = a.history_kb * 1024 if a.history_kb is not None else None
if history is None and git("rev-parse", "--is-shallow-repository") == "false" \
        and git("config", "remote.origin.promisor", check=False) != "true":
    objs = dict(l.split(": ") for l in git("count-objects", "-v").splitlines())
    history = (int(objs["size"]) + int(objs["size-pack"])) * 1024

since = prev.get("commit")
has = lambda c: not subprocess.run(["git", "cat-file", "-e", f"{c}^{{commit}}"], capture_output=True).returncode
if since and not has(since):
    git("fetch", "-q", "--depth", "1", "origin", since, check=False)  # a shallow clone lacks it
have_since = bool(since) and has(since)
if have_since:
    changed = [p for p in git("diff", "-z", "--name-only", "--no-renames", "--diff-filter=AM", since, head).split("\0") if p in sizes]
    title = f"Largest files added or changed since `{since[:7]}`"
else:
    changed = list(sizes)
    title = "Largest files in the repo" + (f" (last run's `{since[:7]}` is gone, so no diff)" if since else " (first run)")
top = sorted(changed, key=sizes.get, reverse=True)[:10]

def binary(path):
    pr = subprocess.Popen(["git", "cat-file", "blob", f"HEAD:{path}"], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    start = pr.stdout.read(8000)  # bounded: a huge blob is never read whole
    pr.kill(); pr.wait()
    return b"\0" in start

is_bin = {p: binary(p) for p in top}
flags = [f"Binary `{p}` ({human(sizes[p])}) added or changed. Binaries belong in a release asset or LFS, not git."
         for p in top if have_since and is_bin[p]]
# every file over the limit, changed or not, so the owner label stays until the file is gone
flags += [f"`{p}` is {human(n)}, over {MAX_FILE_MB:g} MB." for p, n in sorted(sizes.items(), key=lambda x: -x[1])
          if n >= MAX_FILE_MB * 1024 * 1024 and not (have_since and is_bin.get(p))]
for name, now, before in (("Checked-out files", tree, prev.get("tree")), ("Full history", history, prev.get("history"))):
    if now is not None and before not in (None, "na") and int(before) and (now - int(before)) / int(before) * 100 >= MAX_GROWTH_PCT \
            and now - int(before) >= MIN_GROWTH_MB * 1024 * 1024:
        flags.append(f"{name} grew {delta(now, int(before))} since the last run, over {MAX_GROWTH_PCT:g}% and {MIN_GROWTH_MB:g} MB.")

num = lambda v: None if v in (None, "na") else int(v)
print(f"<!-- repo-size: commit={head} tree={tree} history={history if history is not None else 'na'} -->")
print(f"## Repo size, {datetime.date.today()}, `{head[:7]}`\n")
print("| | Now | Since last run |\n|---|---|---|")
print(f"| Checked-out files (what a `--depth 1` clone fetches) | {human(tree)} | {delta(tree, num(prev.get('tree')))} |")
print(f"| Full history | {human(history) if history is not None else 'not measured (shallow or partial clone)'} | "
      f"{delta(history, num(prev.get('history'))) if history is not None else '-'} |\n")
print(f"### {title}\n")
print("| File | Size | Binary |\n|---|---|---|")
for p in top:
    print(f"| `{p}` | {human(sizes[p])} | {'yes' if is_bin[p] else ''} |")
print("\n### Needs the owner\n")
print("\n".join(f"- {f}" for f in flags) if flags else "Nothing.")
