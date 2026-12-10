#!/usr/bin/env bash
# SWE-bench's FAIL_TO_PASS for one PR: each test file the PR adds or changes runs on the base
# commit's code (with the PR's tests on top) and on the PR. Green when at least one fails on the
# base and passes on the PR; red when none does, or when a changed test fails on the PR.
# No changed test file: green, with a note. Env: F2P_BASE (base commit; empty: the merge
# commit's first parent), F2P_RUN (runs one test file, named by $F2P_FILE), F2P_TESTS (regex for
# test paths; empty: the default below).
set -uo pipefail
# A pull_request checkout is a merge commit; its first parent is the base it merged into.
parents=($(git cat-file -p HEAD | awk '/^parent /{print $2}'))
base="${F2P_BASE:-}"
[ -z "$base" ] && [ "${#parents[@]}" -eq 2 ] && base="${parents[0]}"
[ -n "$base" ] || { echo "::error::fail-to-pass: HEAD is not a pull request's merge commit, so set the base input."; exit 1; }
run="${F2P_RUN:?F2P_RUN must run one test file named by \$F2P_FILE}"
tests="${F2P_TESTS:-(^|/)__tests__/|(^|/)test_[^/]+$|[._-](test|spec)\.[^/]+$|Tests?\.[^/.]+$}"
summary="${GITHUB_STEP_SUMMARY:-/dev/null}"
top="$(git rev-parse --show-toplevel)" || exit 1
git cat-file -e "$base^{commit}" 2>/dev/null || git fetch -q --no-tags --depth=1 origin "$base" || exit 1
head="$(git rev-parse HEAD)"
# --no-renames: a renamed test counts as added.
mapfile -t files < <(git diff --name-only --no-renames --diff-filter=AM "$base" "$head" | grep -E "$tests")
if [ "${#files[@]}" -eq 0 ]; then
  echo "fail-to-pass: no test file changed, so there is nothing to prove." | tee -a "$summary"
  exit 0
fi
wt="$(mktemp -d)"
git worktree add -q --detach "$wt" "$base" || exit 1
trap 'git worktree remove --force "$wt"' EXIT
git -C "$wt" checkout -q "$head" -- "${files[@]}" || exit 1

# Runs one test file in a folder and prints its exit code; the output goes to the log in a group.
one() { echo "::group::$2 on the $3" >&2; (cd "$1" && F2P_FILE="$2" bash -c "$run") >&2; local c=$?; echo "::endgroup::" >&2; echo "$c"; }
printf '### fail-to-pass\n\nBase %s, PR %s.\n\n| Changed test | On the base | On the PR | |\n|---|---|---|---|\n' "${base:0:7}" "${head:0:7}" >> "$summary"
proved=0; broken=0
for f in "${files[@]}"; do
  b="$(one "$wt" "$f" base)"; h="$(one "$top" "$f" PR)"
  if [ "$h" -ne 0 ]; then broken=$((broken+1)); v="fails on the PR"
  elif [ "$b" -ne 0 ]; then proved=$((proved+1)); v="tests the change"
  else v="doesn't test the change"; fi
  echo "$f: base exit $b, PR exit $h: $v"
  echo "| \`$f\` | exit $b | exit $h | $v |" >> "$summary"
done
if [ "$broken" -gt 0 ]; then
  echo "::error::fail-to-pass: $broken changed test file(s) fail on the PR itself. Fix them, or narrow the tests regex if they aren't tests."
  exit 1
fi
if [ "$proved" -eq 0 ]; then
  echo "::error::fail-to-pass: every changed test passes without the PR's code change, so none proves it. Add a test that fails without the change."
  exit 1
fi
echo "fail-to-pass: $proved of ${#files[@]} changed test file(s) fail on the base and pass on the PR."
