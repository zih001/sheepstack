#!/usr/bin/env bash
# Self-test for comment-cap.py: a throwaway git repo per case, no network.
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
pass=0; fail=0
unset GITHUB_EVENT_NAME CC_MAX
export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@t GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@t

# $1 = file name, $2 = base content, $3 = PR content. Prints the checker's exit code.
cap() {
  local r; r="$(mktemp -d -p "$work")"; git init -q "$r"; cd "$r" || return
  printf '%b' "$2" > "$1"; git add -A; git commit -qm base; local base; base="$(git rev-parse HEAD)"
  printf '%b' "$3" > "$1"; git add -A; git commit -qm pr
  CC_BASE="$base" python3 "$here/comment-cap.py" > "$work/out" 2>&1; echo $?
}
is() { local got; got="$(cap "$2" "$3" "$4")"; if [ "$got" = "$1" ]; then pass=$((pass+1)); else fail=$((fail+1)); echo "FAIL ($got): $5"; cat "$work/out"; fi; }

is 0 a.py 'x = 1\n' '# why: the API rounds down\nx = 1\n' 'one short comment passes'
is 1 a.py 'x = 1\n' '# We assume the user wants\n# rounding down here.\nx = 1\n' 'a two-line comment fails'
is 1 a.js 'f()\n' '// The user decided that\n// this should retry.\nf()\n' 'a two-line // comment fails'
is 1 a.go 'f()\n' '/* The user decided that\n   this should retry. */\nf()\n' 'a /* */ block fails'
is 1 a.py 'x = 1\n' "# $(printf 'a%.0s' {1..130})\nx = 1\n" 'a 130-char line fails'
is 0 a.py '# old\n# header\nx = 1\n' '# old\n# header, edited\nx = 1\n' 'editing one line of an old block passes'
is 0 a.md 'x\n' '# Title\n# Another\n' 'markdown is not code'
is 0 a.sh 'f\n' '#!/usr/bin/env bash\n# shortcut: no retry, add one if the API flakes\nf\n' 'shebang plus shortcut passes'
is 0 a.py 'x = 1\n' 'import os  # noqa: F401\n# type: ignore\n# SPDX-License-Identifier: MIT\nx = 1\n' 'pragmas and license pass'
is 0 a.py 'x = 1\n' '# /// script\n# dependencies = ["a"]\n# ///\nx = 1\n' 'PEP 723 metadata passes'
is 0 a.ts 'f()\n' '/**\n * Adds two numbers.\n * @param a first\n */\nf()\n' 'an API doc comment passes'
is 0 a.rs 'f()\n' '/// Adds two.\n/// Panics on overflow.\nf()\n' 'a /// doc comment passes'
is 0 a.ts 'x\n' 'const y = a\n  * b\nf()\ng()\n' 'a line starting with * in code is not a comment'
is 1 a.py 'x = 1\n' '# fine\nx = 1\n# note one\n# note two\n' 'the failing block is found after a passing one'

is 0 a.py '# /// script\n# dependencies = []\n# ///\nx = 1\n' '# /// script\n# dependencies = [\n#   "a",\n#   "b",\n# ]\n# ///\nx = 1\n' 'new entries inside an old PEP 723 block pass'
is 0 a.js 'f()\n' '// Copyright (c) 2026 Someone\n// Permission is hereby granted, free of charge,\n// to any person obtaining a copy\nf()\n' 'a whole license header passes'
is 1 a.go 'f()\n/* old\n*/\n' 'f()\n/* old\nnew line one\nnew line two\n*/\n' 'new lines inside an old /* */ block count'

is 0 a.py 'x = 1\n' 'x = 1\ntext = """\n# Heading\n# Subheading\n"""\n' 'lines inside a Python string pass'
is 0 a.sh 'f\n' 'cat <<EOF\n# Heading\n# Subheading\nEOF\nf\n' 'lines inside a heredoc pass'
is 0 a.js 'f()\n' 'const t = `\n# Heading\n# Subheading\n`\nf()\n' 'lines inside a template literal pass'
is 1 a.sh 'f\n' 'cat <<EOF\nx\nEOF\n# one\n# two\nf\n' 'comments after a heredoc still count'

is 1 a.sh 'f\n' 'mask=$((1 << 8))\nn=$((x << y))\n# one\n# two\nf\n' 'an arithmetic shift is not a heredoc'

# $2 = shell that writes the base, $3 = shell that makes the PR from it.
moved() {
  local r got; r="$(mktemp -d -p "$work")"; git init -q "$r"; cd "$r" || return
  eval "$2"; git add -A; git commit -qm base; local base; base="$(git rev-parse HEAD)"
  eval "$3"; git add -A; git commit -qm pr
  CC_BASE="$base" python3 "$here/comment-cap.py" > "$work/out" 2>&1; got=$?
  if [ "$got" = "$1" ]; then pass=$((pass+1)); else fail=$((fail+1)); echo "FAIL ($got): $4"; cat "$work/out"; fi
}
old='printf "import a\\n# one\\n# two\\nx = 1\\n" > old.py'
moved 0 "$old" 'git mv old.py new.py; sed -i "s/import a/import b/" new.py' 'a renamed file with an import edit passes'
moved 0 "$old; echo y = 2 >> old.py" 'printf "# one\\n# two\\nx = 1\\n" > cut.py; printf "import a\\ny = 2\\n" > old.py' 'a comment cut into a new file passes'
moved 0 "$old" 'printf "def f():\\n    # one\\n    # two\\n    x = 1\\n" > split.py; git rm -q old.py' 'a reindented comment moved from a deleted file passes'
moved 1 "$old" 'printf "# one, reworded\\n# two, reworded\\nx = 1\\n" > cut.py; git rm -q old.py' 'a moved comment the PR rewords counts'
moved 1 "$old" 'printf "# one\\n# two\\nx = 1\\n" > a.py; cp a.py b.py; git rm -q old.py' 'a moved comment pasted twice counts once'
moved 1 "$old" 'git mv old.py new.py; printf "# three\\n# four\\n" >> new.py' 'a comment written into a renamed file counts'

echo "comment-cap self-test: $pass passed, $fail failed"
[ "$fail" -eq 0 ]
