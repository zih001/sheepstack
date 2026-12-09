"""Self-check for setup.py's merges: python scripts/test_setup.py"""
import importlib.util, json, subprocess, tempfile
from pathlib import Path

spec = importlib.util.spec_from_file_location("setup", Path(__file__).with_name("setup.py"))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

perms, keys, rules = m.allow_rules(m.RULES.read_text(encoding="utf-8"))
assert perms["allow"] and perms["ask"] and set(keys) == {"approval_policy", "sandbox_mode", "approvals_reviewer"}
assert rules.startswith("prefix_rule(")
assert "Bash(gh project *)" in perms["allow"] and "Bash(gh api graphql *)" in perms["allow"] and "Bash(gh api graphql*mutation*)" in perms["ask"] and "Bash(gh project delete *)" in perms["ask"]

with tempfile.TemporaryDirectory() as d:
    claude, codex = Path(d, "settings.json"), Path(d, "config.toml")
    claude.write_text('{"enabledPlugins": {"x@y": true}, "permissions": {"allow": ["Bash(npm test)"], "deny": ["Bash(rm *)"], "ask": ["PowerShell(gh api graphql*)", "Bash(gh api graphql*)", "Bash(x)"]}}')
    codex.write_text('model = "m"\napproval_policy = "untrusted"\n\n[profiles.x]\napproval_policy = "never"\n')
    s0 = json.loads(claude.read_text())
    s0["hooks"] = {"SessionStart": [{"hooks": [{"type": "command", "command": "other"},
                                               {"type": "command", "command": "bash /old/prune-merged.sh"}]}]}
    claude.write_text(json.dumps(s0))
    for _ in range(2):  # a rerun must not duplicate anything
        m.merge_claude(claude, perms, windows=True)
        m.merge_hook(claude, Path("C:/ws/sheepstack/scripts/prune-merged.sh"))
        m.merge_codex_config(codex, keys)
    m.merge_hook(Path(d, "q.json"), Path("/a b/$x/prune-merged.sh"))
    assert "bash '/a b/$x/prune-merged.sh' --daily" in Path(d, "q.json").read_text()
    s = json.loads(claude.read_text())
    a = s["permissions"]["allow"]
    assert s["enabledPlugins"] == {"x@y": True} and s["permissions"]["deny"] == ["Bash(rm *)"]
    hooks = [h["command"] for g in s["hooks"]["SessionStart"] for h in g["hooks"]]
    assert hooks[0] == "other" and len(hooks) == 2 and 'bash C:/ws/sheepstack/scripts/prune-merged.sh --daily --yes' in hooks[1]
    k = s["permissions"]["ask"]  # retired rules go, the person's own stay
    assert k[0] == "Bash(x)" and not any(r.endswith("(gh api graphql*)") for r in k) and "Bash(gh-board-move *)" in a
    assert a[0] == "Bash(npm test)" and len(a) == len(set(a)) and "PowerShell(git push *)" in a
    t = codex.read_text()
    assert t.count('approval_policy = "on-request"') == 1 and 'approval_policy = "never"' in t
    assert t.index("approvals_reviewer") < t.index("[profiles.x]") and Path(str(codex) + ".bak").exists()
assert m.version("gh version 2.103.3 (2026-10-26)") == (2, 103) >= m.MINIMUMS["gh"]
assert m.version("git version 2.46.0.windows.1") == (2, 46) and m.version("gh version 2.89.0") < m.MINIMUMS["gh"]
root = m.ROOT
for url, want in [("git@github.com:a/sheepstack.git", "a/sheepstack"), ("https://github.com/b/sheepstack", "b/sheepstack"),
                  ("https://github.com/c/sheepstack.git/", "c/sheepstack")]:  # a fork installs from its own origin
    with tempfile.TemporaryDirectory() as d:
        subprocess.run(["git", "init", "-q", d], check=True)
        subprocess.run(["git", "-C", d, "remote", "add", "origin", url], check=True)
        m.ROOT = Path(d)
        assert m.source() == want, (url, m.source())
m.ROOT = root
print("ok")
