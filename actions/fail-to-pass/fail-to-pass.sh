#!/usr/bin/env bash
# SWE-bench's FAIL_TO_PASS for one PR: each test file the PR adds or changes runs on the PR, then
# on the base commit's code with the PR's tests on top, in the same checkout (so installed
# dependencies stay). Green when at least one fails on the base and passes on the PR; red when none
# does, or when a changed test fails on the PR. Green with a note when the only code changed is tests, or nothing
# that looks like code. Code changed with no test: red on a pull request, unless its body has a
# 'no-test: <reason>' line.
# Env: F2P_BASE (base commit; empty: the pull_request merge commit's first parent), F2P_RUN (runs
# one test file, named by $F2P_FILE), F2P_TESTS and F2P_SOURCE (regexes for test and code paths;
# empty: the defaults below), F2P_BODY (the PR body).
set -uo pipefail
run="${F2P_RUN:?F2P_RUN must run one test file named by \$F2P_FILE}"
tests="${F2P_TESTS:-(^|/)test_[^/]*\.[a-z]+$|[._](test|spec)\.(js|jsx|ts|tsx|mjs|cjs|go|py|rb)$|Tests?\.(kt|java|cs|swift|scala)$}"
src="${F2P_SOURCE:-\.(js|jsx|ts|tsx|mjs|cjs|mts|cts|vue|svelte|go|py|rb|php|dart|lua|exs?|kt|kts|java|cs|swift|scala|rs|c|h|cc|cpp|hpp|sh|bash|ps1|sql)$|(^|/)(bin|scripts)/[^/.]+$}"
summary="${GITHUB_STEP_SUMMARY:-/dev/null}"
top="$(git rev-parse --show-toplevel)" && cd "$top" || exit 1
head="$(git rev-parse HEAD)" || exit 1
base="${F2P_BASE:-}"
if [ -z "$base" ]; then
  # Only the default pull_request checkout is a merge commit of base and PR. Read its parents with
  # cat-file: a depth-1 checkout lacks the parent objects, so HEAD^1 would fail.
  parents=($(git cat-file -p HEAD | awk '/^parent /{print $2}'))
  [ "${GITHUB_EVENT_NAME:-pull_request}" = pull_request ] && [ "${GITHUB_SHA:-$head}" = "$head" ] &&
    [ "${#parents[@]}" -eq 2 ] && base="${parents[0]}"
  [ -n "$base" ] || { echo "::error::fail-to-pass: this isn't a default pull_request checkout, so set the base input."; exit 1; }
fi
base="$(git rev-parse -q --verify "$base^{commit}" || { git fetch -q --no-tags --depth=1 origin "$base" && git rev-parse FETCH_HEAD; })" ||
  { echo "::error::fail-to-pass: can't find base $F2P_BASE."; exit 1; }
all="$(git -c core.quotePath=false diff --name-only --no-renames "$base" "$head")" || exit 1
changed="$(git -c core.quotePath=false diff --name-only --no-renames --diff-filter=AM "$base" "$head")" || exit 1
files="$(grep -E -- "$tests" <<<"$changed")"; [ $? -le 1 ] || { echo "::error::fail-to-pass: bad tests regex."; exit 1; }
mapfile -t files < <(printf '%s' "$files" | sed '/^$/d')
code="$(grep -E -- "$src" <<<"$all")"; [ $? -le 1 ] || { echo "::error::fail-to-pass: bad source regex."; exit 1; }
if [ "${#files[@]}" -eq 0 ]; then
  [ -z "$code" ] && { echo "fail-to-pass: no code or test changed, so there is nothing to prove." | tee -a "$summary"; exit 0; }
  # Only a pull request has a body to give a reason in; its own run already enforced this.
  [[ "${GITHUB_EVENT_NAME:-pull_request}" == pull_request* ]] ||
    { echo "fail-to-pass: code changed with no test; not a pull request, so there is no reason to read." | tee -a "$summary"; exit 0; }
  # Keep in step with no-test in hooks/ship-guard.js, which must see every line this accepts.
  why="$(tr -d '\r' <<<"${F2P_BODY:-}" | sed -n 's/^[[:space:]]*no-test:[[:space:]]*\([^[:space:]].*\)$/\1/p' | head -1)"
  [ -n "$why" ] && { echo "fail-to-pass: code changed with no test. The PR says why: $why" | tee -a "$summary"; exit 0; }
  echo "::error::fail-to-pass: code changed (${code//$'\n'/, }) but no test did. Add a test that fails without the change, or a 'no-test: <reason>' line in the PR body, then push a commit (a re-run reads the old body) unless the workflow runs on 'edited'."
  exit 1
fi
if [ -z "$(grep -vxF -f <(printf '%s\n' "${files[@]}") <<<"$code")" ]; then
  echo "fail-to-pass: no code outside the tests changed, so there is no code change to prove." | tee -a "$summary"; exit 0
fi

# Runs one test file in the checkout as it stands; returns its exit code.
# shortcut: a fixed 10-minute cap per run; make it an input if a real suite needs longer.
# The base run is meant to fail, so stop-commands mutes the ::error annotations its reporter prints.
one() {
  local t="" c; echo "::group::$1 on the $2"
  [ "$2" = base ] && { t="f2p-$RANDOM$RANDOM"; echo "::stop-commands::$t"; }
  F2P_FILE="$1" timeout 600 bash -c "$run"; c=$?
  [ -n "$t" ] && echo "::$t::"; echo "::endgroup::"; return "$c"
}
declare -A on_pr
for f in "${files[@]}"; do one "$f" PR; on_pr[$f]=$?; done
# Base code, the PR's tests on top: base versions of every tracked file, minus files the PR added.
# shortcut: files the PR adds outside the tests regex (fixtures, helpers) are absent on the base, so a
# test that needs one fails there for that reason; widen the tests regex if that bites.
trap 'git reset -q --hard "$head"' EXIT
git checkout -q "$base" -- . &&
  git diff -z --name-only --no-renames --diff-filter=A "$base" "$head" | xargs -0 -r git rm -q -f -- &&
  git checkout -q "$head" -- "${files[@]}" || exit 1

printf '### fail-to-pass\n\nBase %s, PR %s.\n\n| Changed test | On the base | On the PR | |\n|---|---|---|---|\n' "${base:0:7}" "${head:0:7}" >> "$summary"
proved=0; broken=0
for f in "${files[@]}"; do
  one "$f" base; b=$?; h="${on_pr[$f]}"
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
