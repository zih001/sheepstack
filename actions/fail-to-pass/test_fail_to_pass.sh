#!/usr/bin/env bash
# Self-test for fail-to-pass.sh: a throwaway git repo per case, no network. bash actions/fail-to-pass/test_fail_to_pass.sh
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
pass=0; fail=0
ok() { if eval "$1"; then pass=$((pass+1)); else fail=$((fail+1)); echo "FAIL: $2"; fi; }
export F2P_RUN='bash "$F2P_FILE"' GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@t GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@t

# A repo whose base has a buggy add(); $1 makes the PR commit. Prints the exit code; the summary lands in $work/<case>.md.
case_run() {
  local r="$work/$2"; git init -q "$r"; cd "$r" || return
  echo 'add() { echo $(( $1 - $2 )); }' > lib.sh; echo 'app' > README.md
  git add -A; git commit -qm base; local base; base="$(git rev-parse HEAD)"
  eval "$1"; git add -A; git commit -qm pr
  F2P_BASE="$base" GITHUB_STEP_SUMMARY="$work/$2.md" bash "$here/fail-to-pass.sh" > "$work/$2.out" 2>&1; echo $?
  cd "$work" || return
}
fixed='echo "add() { echo \$(( \$1 + \$2 )); }" > lib.sh'
proves='mkdir -p tests; echo ". ./lib.sh; [ \"\$(add 2 2)\" = 4 ]" > tests/test_add.sh'
weak='echo ". ./lib.sh; [ \"\$(add 2 0)\" = 2 ]" > test_zero.sh'

ok '[ "$(case_run "$fixed; $proves" fix)" = 0 ]' 'a test that fails on the base is green'
ok 'grep -q "tests/test_add.sh. | exit 1 | exit 0 | tests the change" "$work/fix.md"' 'the summary shows both runs'
ok '[ "$(case_run "$weak" weak)" = 1 ]' 'a test that passes on the base is red'
ok 'grep -q "doesn.t test the change" "$work/weak.out"' 'red says why'
ok '[ "$(case_run "$fixed; $proves; $weak" mixed)" = 0 ]' 'one proving test is enough'
ok '[ "$(case_run "$proves" broken)" = 1 ]' 'a test that fails on the PR too is red'
ok 'grep -q "fail on the PR itself" "$work/broken.out"' 'and says so'
ok '[ "$(case_run "$fixed; $proves; echo {} > notes.json" other)" = 0 ]' 'files that are not tests are skipped'
ok '[ "$(case_run "echo docs >> README.md" docs)" = 0 ]' 'no test changed is green'
ok 'grep -q "nothing to prove" "$work/docs.md"' 'and says so'
ok '[ "$(case_run "$fixed; $proves; git rm -q README.md" del)" = 0 ]' 'a deleted file is ignored'
ok '[ -z "$(git -C "$work/fix" worktree list | sed 1d)" ]' 'the base worktree is removed'
# A test renamed and changed in the PR still counts.
r="$work/ren"; git init -q "$r"; cd "$r" || exit 1
echo 'add() { echo $(( $1 - $2 )); }' > lib.sh; echo '. ./lib.sh; [ "$(add 2 0)" = 2 ]' > test_old.sh
git add -A; git commit -qm base; rb="$(git rev-parse HEAD)"
git mv test_old.sh test_new.sh; eval "$fixed"; echo '[ "$(add 2 2)" = 4 ]' >> test_new.sh; git add -A; git commit -qm pr
ok '[ "$(F2P_BASE="$rb" bash "$here/fail-to-pass.sh" 2>/dev/null | tail -1)" = "fail-to-pass: 1 of 1 changed test file(s) fail on the base and pass on the PR." ]' 'a renamed test counts'
cd "$work" || exit 1
# A merge commit with no F2P_BASE: the base is its first parent, as in a pull_request checkout.
m="$work/merge"; git init -q -b main "$m"; cd "$m" || exit 1
echo 'add() { echo $(( $1 - $2 )); }' > lib.sh; git add -A; git commit -qm base
git switch -qc pr; eval "$fixed; $proves"; git add -A; git commit -qm pr
git switch -q main; echo more > notes.md; git add -A; git commit -qm "main moves on"
git merge -q --no-ff -m merge pr
ok '[ "$(F2P_BASE= bash "$here/fail-to-pass.sh" >/dev/null 2>&1; echo $?)" = 0 ]' 'a merge commit finds its own base'
git reset -q --hard HEAD^1
ok '[ "$(F2P_BASE= bash "$here/fail-to-pass.sh" >/dev/null 2>&1; echo $?)" = 1 ]' 'no merge commit and no base is an error'
cd "$work" || exit 1

echo "test_fail_to_pass: $pass passed, $fail failed"
[ "$fail" -eq 0 ]
