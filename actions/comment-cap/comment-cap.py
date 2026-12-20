#!/usr/bin/env python3
# Fails a PR that adds a comment longer than one short line; inputs are in action.yml.
import collections, io, os, re, subprocess, sys, tokenize

HASH = "py sh bash zsh rb pl r yml yaml toml tf ps1 nix cmake mk".split()
SLASH = "js jsx ts tsx mjs cjs go rs c h cc cpp hpp java kt kts swift cs scala dart php groovy zig".split()
DASH = "sql lua hs elm".split()
MARK = {**{e: "#" for e in HASH}, **{e: "//" for e in SLASH}, **{e: "--" for e in DASH}}
LEGAL = re.compile(r"^(SPDX-|Copyright|Licensed |\(c\) )", re.I)
SKIP = re.compile(r"(^|/)(vendor|node_modules|third_party|dist|build)/|\.min\.")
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
    """Returns a whole-line comment's text, None for an exempt comment, or False for a code line."""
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
        if state["block"] or s.startswith("/*"):
            state["block"] = "*/" not in s
            return re.sub(r"^(/\*|\*/|\*)|\*/$", "", s).strip()
    return s[len(mark):].strip() if s.startswith(mark) else False


def literal_lines(src, ext):
    """Line numbers inside multi-line strings, heredocs or template literals, which hold data, not comments."""
    inside = set()
    if ext == "py":
        try:
            for tok in tokenize.generate_tokens(io.StringIO(src).readline):
                if tok.type == tokenize.STRING or tok.type == getattr(tokenize, "FSTRING_MIDDLE", -1):
                    inside.update(range(tok.start[0] + 1, tok.end[0] + 1))
        except (tokenize.TokenError, SyntaxError):
            pass
        return inside
    end, tick = None, False
    for n, line in enumerate(src.splitlines(), 1):
        if end is not None:
            inside.add(n)
            end = None if line.strip() == end else end
        elif tick:
            inside.add(n)
        if ext in ("sh", "bash", "zsh") and end is None and n not in inside:
            m = None if re.search(r"\(\([^)]*<<", line) else re.search(r"(?<!<)<<(?!<)-?\s*['\"]?([A-Za-z_]\w*)", line)
            end = m.group(1) if m else None
        if ext in ("js", "jsx", "ts", "tsx", "mjs", "cjs"):
            # shortcut: counts backticks per line, so one inside a quote or comment can flip it; use a tokenizer if that bites.
            tick ^= len(re.findall(r"(?<!\\)`", line)) % 2 == 1
    return inside


def added_lines(base):
    """Maps each added, modified or renamed file to the lines the PR wrote, leaving out lines it only moved."""
    diff = git("-c", "core.quotePath=false", "diff", "-U0", "-M", base, "HEAD")
    added, removed, path, hunk = {}, collections.Counter(), None, False
    for line in diff.splitlines():
        if line.startswith("diff --git "):
            hunk = False
        elif not hunk and line.startswith("+++ "):
            path = line[6:] if line.startswith("+++ b/") else None
        elif line.startswith("@@"):
            hunk, n = True, int(re.search(r"\+(\d+)", line).group(1))
        elif hunk and line.startswith("-"):
            removed[line[1:].strip()] += 1
        elif hunk and line.startswith("+") and path:
            added.setdefault(path, {})[n] = line[1:].strip()
            n += 1
    # A line whose text the diff removes elsewhere was moved, not written; each removal covers one copy.
    wrote = {}
    for p, lines in added.items():
        wrote[p] = set()
        for n, t in lines.items():
            if removed[t] > 0:
                removed[t] -= 1
            else:
                wrote[p].add(n)
    return wrote


def main():
    limit = int(os.environ.get("CC_MAX") or 120)
    bad = []
    for path, added in added_lines(base_commit()).items():
        ext = path.rsplit(".", 1)[-1].lower() if "." in path else ""
        mark = None if SKIP.search(path) else MARK.get(ext)
        if not mark or not added:
            continue
        # Walks the whole file so blocks opened above the PR's lines keep their state; only added lines count.
        state, legal, run = {"doc": False, "skip": False, "block": False}, False, []
        src = git("show", f"HEAD:{path}")
        literal = literal_lines(src, ext)
        for n, line in enumerate(src.splitlines() + [""], 1):
            text = False if n in literal else comment(line, mark, state)
            legal = text is not False and (legal or bool(text and LEGAL.match(text)))
            if text is False or text is None or legal or n not in added or ALLOW.match(text):
                if len(run) > 1:
                    bad.append((path, run[0], f"{len(run)}-line comment"))
                run = []
                continue
            if len(text) > limit:
                bad.append((path, n, f"{len(text)}-char comment"))
            run.append(n)

    for p, n, what in bad:
        print(f"::error file={p},line={n}::comment-cap: {what}. Keep the one-line why the code can't show; "
              "delete narration, assumptions and decisions (they belong in the PR). "
              "Debt goes in one line: shortcut: <the limit>, <when to upgrade>.")
    if bad:
        sys.exit(1)
    print("comment-cap: every added comment is one short line.")


if __name__ == "__main__":
    main()
