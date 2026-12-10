#!/usr/bin/env python3
# Fails a PR that adds a comment longer than one short line; inputs are in action.yml.
import os, re, subprocess, sys

HASH = "py sh bash zsh rb pl r yml yaml toml tf ps1 nix cmake mk".split()
SLASH = "js jsx ts tsx mjs cjs go rs c h cc cpp hpp java kt kts swift cs scala dart php groovy zig".split()
DASH = "sql lua hs elm".split()
MARK = {**{e: "#" for e in HASH}, **{e: "//" for e in SLASH}, **{e: "--" for e in DASH}}
SKIP = re.compile(r"(^|/)(vendor|node_modules|third_party|dist|build)/|\.min\.")
# Comments that are tooling, legal text or tracked debt, not prose.
ALLOW = re.compile(
    r"^(shortcut:|ponytail:|SPDX-|Copyright|Licensed |!|-\*-|noqa|type:\s*ignore|pyright:|mypy:|pylint:|ruff:"
    r"|fmt:|isort:|eslint-|prettier-ignore|biome-ignore|@ts-|tslint:|nolint|NOLINT|go:|\+build|shellcheck "
    r"|rubocop:|istanbul |c8 |clang-format|https?://\S+$|#\d+$)", re.I)


def git(*a):
    return subprocess.run(["git", *a], capture_output=True, text=True, check=True).stdout


def base_commit():
    base = os.environ.get("CC_BASE", "")
    if not base:
        parents = [l.split()[1] for l in git("cat-file", "-p", "HEAD").splitlines() if l.startswith("parent ")]
        if os.environ.get("GITHUB_EVENT_NAME", "pull_request") != "pull_request" or len(parents) != 2:
            sys.exit("::error::comment-cap: this isn't a default pull_request checkout, so set the base input.")
        base = parents[0]
    try:
        return git("rev-parse", "-q", "--verify", base + "^{commit}").strip()
    except subprocess.CalledProcessError:
        try:
            git("fetch", "-q", "--no-tags", "--depth=1", "origin", base)
            return git("rev-parse", "FETCH_HEAD").strip()
        except subprocess.CalledProcessError:
            sys.exit(f"::error::comment-cap: can't find base {base}.")


def comment(line, mark, state):
    """Returns the comment text of a whole-line comment that counts, or None."""
    s = line.strip()
    if mark == "#" and re.match(r"#\s*/// \w", s):
        state["skip"] = True  # PEP 723 inline-metadata block
    if state["skip"]:
        state["skip"] = not re.fullmatch(r"#\s*///", s)
        return None
    if mark == "//":
        if s.startswith("/**"):
            state["doc"] = "*/" not in s[3:]
            return None
        if state["doc"]:
            state["doc"] = "*/" not in s
            return None
        if s.startswith(("///", "//!")):
            return None
        if state["block"] or s.startswith(("/*", "*")):
            state["block"] = "*/" not in s
            text = re.sub(r"^(/\*|\*/|\*)|\*/$", "", s).strip()
            return None if ALLOW.match(text) else text
    if not s.startswith(mark):
        return None
    text = s[len(mark):].strip()
    return None if ALLOW.match(text) else text


def main():
    limit = int(os.environ.get("CC_MAX") or 120)
    base = base_commit()
    diff = git("-c", "core.quotePath=false", "diff", "-U0", "--no-renames", "--diff-filter=AM", base, "HEAD")
    bad, path, mark, prev, run = [], None, None, None, []

    def flush():
        if len(run) > 1:
            bad.append((path, run[0][0], f"{len(run)}-line comment"))
        run.clear()

    for line in diff.splitlines():
        if line.startswith("+++ "):
            flush()
            path = line[6:] if line.startswith("+++ b/") else None
            ext = path.rsplit(".", 1)[-1].lower() if path and "." in path else ""
            mark = None if not path or SKIP.search(path) else MARK.get(ext)
            state = {"doc": False, "skip": False, "block": False}
        elif line.startswith("@@") and mark:
            flush()
            prev = int(re.search(r"\+(\d+)", line).group(1)) - 1
        elif line.startswith("+") and mark:
            prev += 1
            text = comment(line[1:], mark, state)
            if text is None:
                flush()
                continue
            if len(text) > limit:
                bad.append((path, prev, f"{len(text)}-char comment"))
            run.append((prev, text))
    flush()

    for p, n, what in bad:
        print(f"::error file={p},line={n}::comment-cap: {what}. Keep the one-line why the code can't show; "
              "delete narration, assumptions and decisions (they belong in the PR). "
              "Debt goes in one line: shortcut: <the limit>, <when to upgrade>.")
    if bad:
        sys.exit(1)
    print("comment-cap: every added comment is one short line.")


if __name__ == "__main__":
    main()
