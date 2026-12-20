#!/usr/bin/env bash
# Self-test for fail-to-pass.sh: a throwaway git repo per case, no network. bash actions/fail-to-pass/test_fail_to_pass.sh
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
pass=0; fail=0
ok() { if eval "$1"; then pass=$((pass+1)); else fail=$((fail+1)); echo "FAIL: $2"; fi; }
unset GITHUB_STEP_SUMMARY GITHUB_EVENT_NAME GITHUB_SHA F2P_TESTS F2P_SOURCE F2P_BASE F2P_BODY # set when the real check runs this
export F2P_RUN='bash "$F2P_FILE"' GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@t GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@t

buggy='echo "add() { echo \$(( \$1 - \$2 )); }" > lib.sh'
fixed='echo "add() { echo \$(( \$1 + \$2 )); }" > lib.sh'
tweak='echo "# tidy" >> lib.sh'
proves='mkdir -p tests; echo ". ./lib.sh; [ \"\$(add 2 2)\" = 4 ]" > tests/test_add.sh'
weak='echo ". ./lib.sh; [ \"\$(add 2 0)\" = 2 ]" > test_zero.sh'

# A repo whose base has a buggy add() and an installed, git-ignored vendor/dep.sh; $1 makes the PR
# commit. Prints the exit code; output goes to $work/<case>.out and the summary to $work/<case>.md.
case_run() {
  local r="$work/$2"; git init -q "$r"; cd "$r" || return
  eval "$buggy"; echo app > README.md; echo vendor/ > .gitignore
  git add -A; git commit -qm base; local base; base="$(git rev-parse HEAD)"
  mkdir vendor; echo 'dep() { echo ok; }' > vendor/dep.sh
  eval "$1"; git add -A; git commit -qm pr
  F2P_BASE="${3:-$base}" GITHUB_STEP_SUMMARY="$work/$2.md" bash "$here/fail-to-pass.sh" > "$work/$2.out" 2>&1; echo $?
}

ok '[ "$(case_run "$fixed; $proves" fix)" = 0 ]' 'a test that fails on the base is green'
ok 'grep -q "tests/test_add.sh. | exit 1 | exit 0 | tests the change" "$work/fix.md"' 'the summary shows both runs'
ok '[ -z "$(git -C "$work/fix" status --porcelain)" ] && grep -q "+" "$work/fix/lib.sh"' 'the checkout is back on the PR'
ok '[ "$(case_run "$tweak; $weak" weak)" = 1 ]' 'a test that passes on the base is red'
ok 'grep -q "doesn.t test the change" "$work/weak.out"' 'red says why'
ok '[ "$(case_run "$tweak; $proves" broken)" = 1 ] && grep -q "fail on the PR itself" "$work/broken.out"' 'a test that fails on the PR is red'
ok '[ "$(case_run "$fixed; $proves; $weak" mixed)" = 0 ]' 'one proving test is enough'
ok '[ "$(case_run "echo docs >> README.md" docs)" = 0 ] && grep -q "nothing to prove" "$work/docs.md"' 'no test changed is green'
ok '[ "$(case_run "$fixed" notest)" = 1 ] && grep -q "but no test did" "$work/notest.out"' 'code with no test is red'
crlf=$'Fixes it.\r\nno-test: the bug only shows on a real device\r\n'
ok '[ "$(F2P_BODY="$crlf" case_run "$fixed" why)" = 0 ] && grep -q "says why: the bug only shows on a real device$" "$work/why.md"' 'a no-test reason in the body makes it green'
ok '[ "$(GITHUB_EVENT_NAME=push case_run "$fixed" push)" = 0 ] && grep -q "not a pull request" "$work/push.md"' 'code with no test outside a PR is green with a note'
ok '[ "$(case_run "mkdir scripts; echo echo hi > scripts/tool" bin)" = 1 ]' 'a script with no extension counts as code'
ok '[ "$(F2P_BODY="no-test:   " case_run "$fixed" blank)" = 1 ]' 'an empty reason is still red'
ok '[ "$(F2P_SOURCE="(" case_run "$fixed" srcre)" = 1 ]' 'a bad source regex is an error, not green'
ok '[ "$(case_run "$weak" only)" = 0 ] && grep -q "no code outside the tests changed" "$work/only.md"' 'a test-only PR is green'
ok '[ "$(case_run "$weak; echo docs >> README.md" testdoc)" = 0 ]' 'a test and a doc with no code is green (#16)'
ok '[ "$(F2P_TESTS="^tests/" F2P_SOURCE="^lib\.sh$" case_run "$tweak" scoped)" = 1 ]' 'code in the area with no area test is red'
other='echo "mul() { echo 0; }" > mul.sh; echo ". ./mul.sh; [ \"\$(mul 2 3)\" = 0 ]" > test_mul.sh'
ok '[ "$(F2P_TESTS="^tests/" F2P_SOURCE="^lib\.sh$" case_run "$other; mkdir tests; echo true > tests/test_a.sh" area)" = 0 ]' 'another area'\''s code beside a test-only change here is green (#16)'
ok '[ "$(case_run "$tweak; echo \". ./vendor/dep.sh; [ \\\"\\\$(dep)\\\" = ok ]\" > test_dep.sh" dep)" = 1 ]' 'installed files stay for the base run'
ok '[ "$(case_run "echo \"mul() { echo \\\$(( \\\$1 * \\\$2 )); }\" > mul.sh; echo \". ./mul.sh; [ \\\"\\\$(mul 2 3)\\\" = 6 ]\" > test_mul.sh" new)" = 0 ] && [ -f "$work/new/mul.sh" ]' 'a file the PR adds is gone on the base and back after'
ok '[ "$(case_run "$fixed; echo \". ./lib.sh; [ \\\"\\\$(add 1 1)\\\" = 2 ]\" > test_é.sh" utf)" = 0 ] && grep -q "test_é.sh. | exit 1" "$work/utf.md"' 'a non-ASCII test name counts'
ok '[ "$(case_run "$fixed; $proves" ref HEAD~1)" = 0 ]' 'the base can be a ref'
ok '[ "$(case_run "$fixed" nobase does-not-exist)" = 1 ]' 'an unknown base is an error, not green'
ok '[ "$(F2P_TESTS="(" case_run "$fixed; $proves" regex)" = 1 ]' 'a bad regex is an error, not green'
ok '[ "$(F2P_TESTS="(^|/)check_" case_run "$fixed; echo \". ./lib.sh; [ \\\"\\\$(add 2 2)\\\" = 4 ]\" > check_add.sh" own)" = 0 ]' 'the tests regex can be set'
annotates='echo "echo ::error::boom; . ./lib.sh; [ \"\$(add 2 2)\" = 4 ]" > test_ann.sh'
ok '[ "$(case_run "$fixed; $annotates" ann)" = 0 ] && sed -n "/::stop-commands::/,/::f2p-/p" "$work/ann.out" | grep -q "^::error::boom"' 'the base run'\''s annotations are muted'
ok '[ "$(case_run "$tweak; $annotates" annpr)" = 1 ] && grep -m1 -B1 "^::error::boom" "$work/annpr.out" | grep -q "on the PR"' 'a PR-run failure still annotates'

# A test renamed and changed in the PR still counts.
r="$work/ren"; git init -q "$r"; cd "$r" || exit 1
eval "$buggy"; echo '. ./lib.sh; [ "$(add 2 0)" = 2 ]' > test_old.sh; git add -A; git commit -qm base; rb="$(git rev-parse HEAD)"
git mv test_old.sh test_new.sh; eval "$fixed"; echo '[ "$(add 2 2)" = 4 ]' >> test_new.sh; git add -A; git commit -qm pr
ok '[ "$(F2P_BASE="$rb" bash "$here/fail-to-pass.sh" 2>/dev/null | tail -1)" = "fail-to-pass: 1 of 1 changed test file(s) fail on the base and pass on the PR." ]' 'a renamed test counts'
ok '[ -f test_new.sh ] && [ ! -e test_old.sh ]' 'a file the PR deleted is gone again after'

# A merge commit with no F2P_BASE: the base is its first parent, as in a pull_request checkout.
m="$work/merge"; git init -q -b main "$m"; cd "$m" || exit 1
eval "$buggy"; git add -A; git commit -qm base
git switch -qc pr; eval "$fixed; $proves"; git add -A; git commit -qm pr
git switch -q main; echo more > notes.md; git add -A; git commit -qm "main moves on"
git merge -q --no-ff -m merge pr
ok '[ "$(bash "$here/fail-to-pass.sh" >/dev/null 2>&1; echo $?)" = 0 ]' 'a merge commit finds its own base'
ok '[ "$(GITHUB_EVENT_NAME=push bash "$here/fail-to-pass.sh" >/dev/null 2>&1; echo $?)" = 1 ]' 'outside pull_request the base must be given'
git reset -q --hard HEAD^1
ok '[ "$(bash "$here/fail-to-pass.sh" >/dev/null 2>&1; echo $?)" = 1 ]' 'no merge commit and no base is an error'

echo "test_fail_to_pass: $pass passed, $fail failed"
[ "$fail" -eq 0 ]
