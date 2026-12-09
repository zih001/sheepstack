"""Set up sheepstack on this machine: check tool versions, install the six plugins for Claude Code and Codex,
then merge the allow rules from docs/setup.md ("Allow routine calls") into user settings, and add the user-level
SessionStart hook that runs prune-merged.sh once a day, install gh-board-move into ~/.local/bin, and turn on
git's fetch.prune so branches deleted on GitHub drop out of every local clone's branch list.
Safe to rerun. Run again after a sheepstack change to those rules.
Installed packs are skipped (no network); add --update to refresh them.
Usage: python scripts/setup.py [--update]   (python3 on Linux/macOS)"""
import json, os, re, shlex, shutil, subprocess, sys, time
from pathlib import Path

PLUGINS = ["sheepstack", "ponytail", "pstack", "thermos", "egm", "unslop"]  # packs.tracked.json lists more: those are read by path, never installed
ROOT = Path(__file__).resolve().parent.parent
RULES = ROOT / "docs" / "setup.md"
PRUNE = Path(__file__).resolve().with_name("prune-merged.sh")
BOARD_MOVE = Path(__file__).resolve().with_name("gh-board-move")
HOME = Path.home()
# rules an earlier version listed; a rerun removes them so the narrower ones take effect
RETIRED = {"ask": ["Bash(gh api graphql*)"]}


def source():
    """owner/sheepstack from this clone's origin, so a fork installs itself."""
    url = subprocess.run(["git", "-C", str(ROOT), "remote", "get-url", "origin"],
                         capture_output=True, text=True).stdout.strip()
    m = re.search(r"github\.com[:/]([^/]+/[^/]+?)(?:\.git)?/?$", url)
    if not m:
        sys.exit(f"can't read a GitHub owner/repo from this clone's origin ({url or 'none'}); clone sheepstack with git first")
    return m.group(1)

# gh 2.103 has `--attach` for verify's screenshot comments (2.89 doesn't); git 2.5 added worktrees;
# uv runs the art and mock-up scripts with their inline dependencies (optional: those skills say how to run without it)
MINIMUMS = {"gh": (2, 103), "git": (2, 5), "uv": (0, 4)}
UPGRADE = {"gh": "https://github.com/cli/cli#installation", "git": "https://git-scm.com/downloads",
           "uv": "https://docs.astral.sh/uv/getting-started/installation/"}


def version(text):
    m = re.search(r"(\d+)\.(\d+)", text)
    return tuple(map(int, m.groups())) if m else (0, 0)


def check_tools():
    """Only checks and prints; never installs."""
    for tool, low in MINIMUMS.items():
        path = shutil.which(tool)
        have = version(subprocess.run([path, "--version"], capture_output=True, text=True).stdout) if path else None
        if have and have >= low:
            print(f"ok   {tool} {have[0]}.{have[1]}")
        else:
            got = f"{have[0]}.{have[1]}" if have else "missing"
            print(f"OLD  {tool} {got}, need {low[0]}.{low[1]}+: upgrade from {UPGRADE[tool]}")


def blocks(text, lang):
    return re.findall(r"```" + lang + r"\n(.*?)```", text, re.S)


def allow_rules(text):
    perms = next(json.loads(b)["permissions"] for b in blocks(text, "json") if '"permissions"' in b)
    toml = blocks(text, "toml")[0]
    keys = dict(re.findall(r'^(\w+)\s*=\s*("[^"]*")', toml, re.M))
    section = text[text.index("## Allow routine calls"):]
    rules = blocks(section, "python")[0]
    return perms, keys, rules


def backup(path):
    if path.exists():
        shutil.copyfile(path, str(path) + ".bak")


def merge_claude(path, perms, windows):
    backup(path)
    s = json.loads(path.read_text(encoding="utf-8-sig")) if path.exists() else {}
    p = s.setdefault("permissions", {})
    for k in ("allow", "ask"):
        new = list(perms[k])
        if windows:  # Claude Code may run commands through its PowerShell tool on Windows
            new += [r.replace("Bash(", "PowerShell(", 1) for r in perms[k] if r.startswith("Bash(")]
        old = {f for r in RETIRED.get(k, []) for f in (r, r.replace("Bash(", "PowerShell(", 1))}
        p[k] = list(dict.fromkeys([r for r in p.get(k, []) if r not in old] + new))
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(s, indent=2) + "\n", encoding="utf-8")


def merge_hook(path, script):
    """One SessionStart hook runs prune-merged.sh in the background; a rerun replaces it, so a moved clone is fine."""
    s = json.loads(path.read_text(encoding="utf-8-sig")) if path.exists() else {}
    cmd = f'(nohup bash {shlex.quote(script.as_posix())} --daily --yes </dev/null >/dev/null 2>&1 &); exit 0'
    groups = s.setdefault("hooks", {}).setdefault("SessionStart", [])
    for g in groups:
        g["hooks"] = [h for h in g.get("hooks", []) if "prune-merged.sh" not in h.get("command", "")]
    groups[:] = [g for g in groups if g["hooks"]] + [{"hooks": [{"type": "command", "command": cmd}]}]
    path.write_text(json.dumps(s, indent=2) + "\n", encoding="utf-8")


def merge_codex_config(path, keys):
    backup(path)
    t = path.read_text(encoding="utf-8") if path.exists() else ""
    m = re.search(r"^\s*\[", t, re.M)  # top-level keys must come before the first [table]
    head, rest = (t[: m.start()], t[m.start():]) if m else (t, "")
    top = ""
    for k, v in keys.items():
        line = f"{k} = {v}"
        head, n = re.subn(rf"^\s*{k}\s*=.*$", line, head, flags=re.M)
        if not n:
            top += line + "\n"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(top + head + rest, encoding="utf-8")


def install_board_move():
    """Copy, not link, so the allowed command can't change under a later pull without a rerun."""
    dest = HOME / ".local" / "bin" / "gh-board-move"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.unlink(missing_ok=True)  # replace a symlink, don't write through it
    shutil.copyfile(BOARD_MOVE, dest)
    dest.chmod(0o755)
    on_path = str(dest.parent) in os.environ.get("PATH", "").split(os.pathsep)
    print(f"ok   gh-board-move in {dest.parent}" + ("" if on_path else " (not on PATH: add it)"))


def sh(*cmd):
    # owner/repo sources may clone over SSH; send them over HTTPS for this process only
    env = dict(os.environ, GIT_CONFIG_COUNT="1", GIT_CONFIG_KEY_0="url.https://github.com/.insteadOf",
               GIT_CONFIG_VALUE_0="git@github.com:")
    r = subprocess.run(cmd, env=env, capture_output=True, text=True)
    if r.returncode and "429" in r.stderr + r.stdout:  # GitHub rate limit: wait once, retry once
        time.sleep(20)
        r = subprocess.run(cmd, env=env, capture_output=True, text=True)
    return r


def run(*cmd, may_fail=False):
    r = sh(*cmd)
    print(("ok   " if r.returncode == 0 else "skip " if may_fail else "FAIL ") + " ".join(cmd[1:]))
    out = (r.stderr or r.stdout).strip()
    if r.returncode and out and not may_fail:
        print("     " + out.splitlines()[-1])
    return r.returncode == 0


def install(update):
    claude, codex = shutil.which("claude"), shutil.which("codex")
    if claude:
        print("checking claude marketplace...")
        run(claude, "plugin", "marketplace", "add", source(), may_fail=True)  # fails if already added
        run(claude, "plugin", "marketplace", "update", "sheepstack")
        km = HOME / ".claude" / "plugins" / "known_marketplaces.json"
        if km.exists():  # Claude Code then refreshes sheepstack's marketplace and its installed packs at startup
            k = json.loads(km.read_text(encoding="utf-8"))
            if "sheepstack" in k and not k["sheepstack"].get("autoUpdate"):
                k["sheepstack"]["autoUpdate"] = True
                km.write_text(json.dumps(k, indent=2) + "\n", encoding="utf-8")
                print("ok   claude auto-update on for sheepstack")
        reg = HOME / ".claude" / "plugins" / "installed_plugins.json"
        have = json.loads(reg.read_text(encoding="utf-8"))["plugins"] if reg.exists() else {}
        for p in PLUGINS:
            if not any(e.get("scope") == "user" for e in have.get(f"{p}@sheepstack", [])):
                print(f"installing claude {p}...")
                run(claude, "plugin", "install", f"{p}@sheepstack")
            elif update:
                print(f"checking claude {p}...")
                r = sh(claude, "plugin", "update", f"{p}@sheepstack")
                print(("skipped   " if "already at the latest" in r.stdout else "updated   " if r.returncode == 0
                       else "FAIL      ") + f"claude {p}")
            else:
                print(f"skipped   claude {p} (installed)")
    if codex:
        print("checking codex marketplace...")
        run(codex, "plugin", "marketplace", "add", source(), may_fail=True)
        if update:  # Codex also upgrades git marketplaces itself at startup, and this step is slow
            run(codex, "plugin", "marketplace", "upgrade", "sheepstack")
        cfg = HOME / ".codex" / "config.toml"
        have = cfg.read_text(encoding="utf-8") if cfg.exists() else ""
        for p in PLUGINS:
            if f'[plugins."{p}@sheepstack"]' in have and not update:
                print(f"skipped   codex {p} (installed)")
            else:
                print(f"installing codex {p}...")
                run(codex, "plugin", "add", f"{p}@sheepstack")
    if not (claude or codex):
        print("neither claude nor codex is on PATH: skipped plugin installs")


def main():
    perms, keys, rules = allow_rules(RULES.read_text(encoding="utf-8"))
    check_tools()
    install("--update" in sys.argv)
    merge_claude(HOME / ".claude" / "settings.json", perms, os.name == "nt")
    if sys.platform != "darwin":  # the script needs bash 4, timeout and /proc, which stock macOS lacks
        merge_hook(HOME / ".claude" / "settings.json", PRUNE)
    merge_codex_config(HOME / ".codex" / "config.toml", keys)
    (HOME / ".codex" / "rules").mkdir(parents=True, exist_ok=True)
    (HOME / ".codex" / "rules" / "routine.rules").write_text(rules, encoding="utf-8")
    print("ok   allow rules merged into ~/.claude/settings.json and ~/.codex/")
    install_board_move()
    run("git", "config", "--global", "fetch.prune", "true")
    print("skip daily prune hook: not on macOS" if sys.platform == "darwin"
          else "ok   daily prune hook in ~/.claude/settings.json (log: ~/.claude/sheepstack-prune.log)")
    print("Next: restart Claude Code and Codex. In Codex, trust ponytail's hooks and sheepstack's ship guard in /hooks.")


if __name__ == "__main__":
    sys.exit(main())
